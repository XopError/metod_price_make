"""Participant 4: API wiring, errors, logging and coherent responses."""
import json
import logging
import os
import time
from collections import OrderedDict
from contextlib import asynccontextmanager
from threading import RLock
from typing import Annotated
from uuid import UUID,uuid4

from fastapi import FastAPI,Header,Query,Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse,Response
from starlette.exceptions import HTTPException
from sqlalchemy import func,select
from sqlalchemy.exc import OperationalError

from .analytics import comparisons,get_analysis
from .database import (AnalysisRun,AuditEvent,Client,Database,Deal,DealVersion,
                       Product,Revision,client_dto)
from .deals import create_client,create_deal,change_deal,list_deals
from .errors import DomainError
from .migrate import DEFAULT_URL
from .schemas import (ClientCreate,ClientQuery,CompareQuery,DealCreate,DealUpdate,
    DealQuery,EmptyQuery,PageQuery,Scope,SegmentQuery,VersionQuery,scope_of)


def create_app(database_url=None,seed=False):
    db=Database(database_url or os.getenv('DATABASE_URL',DEFAULT_URL))
    logging.basicConfig(level=logging.INFO,format='%(asctime)s %(levelname)s %(name)s %(message)s')
    logger=logging.getLogger('pricing.requests')

    @asynccontextmanager
    async def lifespan(app):
        db.initialize(seed=seed or os.getenv('SEED_DEMO')=='true')
        yield
        db.engine.dispose()

    app=FastAPI(title='Методика ценообразования',version='2.0.0',lifespan=lifespan)
    app.state.db=db
    responses=OrderedDict();response_lock=RLock()

    def json_result(key,payload):
        with response_lock:
            if key not in responses:
                responses[key]=json.dumps(payload,ensure_ascii=False,separators=(',',':'),allow_nan=False).encode()
                while len(responses)>16:responses.popitem(last=False)
            else:responses.move_to_end(key)
            content=responses[key]
        return Response(content=content,media_type='application/json')

    def error(request,status,code,message,fields=None):
        return JSONResponse(status_code=status,content={'error':dict(code=code,message=message,
            fields=fields or [],requestId=getattr(request.state,'request_id',str(uuid4())))})

    @app.middleware('http')
    async def request_id(request,call_next):
        request.state.request_id=str(uuid4());started=time.perf_counter()
        try:response=await call_next(request)
        except Exception:
            logger.exception('request.failed request_id=%s path=%s',request.state.request_id,request.url.path)
            response=error(request,500,'INTERNAL_ERROR','Не удалось выполнить запрос. Повторите попытку.')
        response.headers['X-Request-Id']=request.state.request_id
        response.headers['Cache-Control']='no-store'
        if request.method!='GET' or response.status_code>=400:
            logger.info('request.completed request_id=%s method=%s path=%s status=%s elapsed_ms=%.3f',
                request.state.request_id,request.method,request.url.path,response.status_code,(time.perf_counter()-started)*1000)
        return response

    @app.exception_handler(RequestValidationError)
    async def validation(request,exc):
        fields=[dict(path='.'.join(map(str,row['loc'][1:])),code=row['type'],message=row['msg']) for row in exc.errors()]
        logger.warning('validation.failed request_id=%s fields=%s',request.state.request_id,[row['path'] for row in fields])
        return error(request,422,'VALIDATION_ERROR','Проверьте заполненные поля',fields)

    @app.exception_handler(DomainError)
    async def domain_error(request,exc):
        return error(request,exc.status,exc.code,exc.message,
            [dict(path=exc.path,code=exc.code,message=exc.message)] if exc.path else [])

    @app.exception_handler(HTTPException)
    async def http_error(request,exc):
        return error(request,exc.status_code,'NOT_FOUND' if exc.status_code==404 else 'HTTP_ERROR',
            'Страница или запись не найдена' if exc.status_code==404 else 'Недопустимый запрос')

    def ensure_product(scope):
        if scope.product_key not in db.product_keys:raise DomainError('Неизвестный пакет услуг',path='productKey')

    def current_analysis(scope):
        ensure_product(scope)
        for attempt in range(5):
            try:return get_analysis(db,scope)
            except OperationalError as exc:
                if getattr(exc.orig,'sqlstate',None)!='40001' or attempt==4:raise

    @app.get('/api/v1/health')
    def health():
        with db.read() as session:return dict(status='ok',dataRevision=session.get(Revision,1).revision)

    @app.get('/api/v1/products')
    def products(query:Annotated[EmptyQuery,Query()]):
        with db.read() as session:
            return dict(items=[dict(key=p.key,name=p.name) for p in session.scalars(select(Product).order_by(Product.key))],
                dataRevision=session.get(Revision,1).revision)

    @app.get('/api/v1/clients')
    def clients(query:Annotated[ClientQuery,Query()]):
        with db.read() as session:
            base=select(Client).where(Client.search_name.contains(query.search.casefold(),autoescape=True))
            total=session.scalar(select(func.count()).select_from(base.subquery()))
            rows=session.scalars(base.order_by(Client.id).offset(query.offset).limit(query.limit))
            return dict(items=[client_dto(row) for row in rows],total=total,offset=query.offset,limit=query.limit,
                dataRevision=session.get(Revision,1).revision)

    @app.post('/api/v1/clients',status_code=201)
    def client_create(body:ClientCreate):return create_client(db,body)

    @app.post('/api/v1/deals',status_code=201)
    def deal_create(body:DealCreate,idempotency_key:Annotated[str,Header(alias='Idempotency-Key')]):
        return create_deal(db,body,idempotency_key)

    @app.put('/api/v1/deals/{deal_id}')
    def deal_update(deal_id:UUID,body:DealUpdate):return change_deal(db,str(deal_id),body.expected_version,body)

    @app.delete('/api/v1/deals/{deal_id}')
    def deal_delete(deal_id:UUID,query:Annotated[VersionQuery,Query()]):
        return change_deal(db,str(deal_id),query.expected_version)

    @app.get('/api/v1/deals/{deal_id}/history')
    def deal_history(deal_id:UUID):
        with db.read() as session:
            if session.get(Deal,str(deal_id)) is None:raise DomainError('Сделка не найдена','NOT_FOUND',404)
            rows=session.scalars(select(DealVersion).where(DealVersion.deal_id==str(deal_id)).order_by(DealVersion.version))
            return dict(items=[dict(version=row.version,action=row.action,changedAt=row.changed_at.isoformat(),deal=row.snapshot_json) for row in rows])

    @app.get('/api/v1/activity')
    def activity(query:Annotated[PageQuery,Query()]):
        with db.read() as session:
            total=session.scalar(select(func.count()).select_from(AuditEvent))
            rows=session.scalars(select(AuditEvent).order_by(AuditEvent.created_at.desc(),AuditEvent.id).offset(query.offset).limit(query.limit))
            return dict(items=[dict(id=row.id,action=row.action,entityId=row.entity_id,dataRevision=row.data_revision,createdAt=row.created_at.isoformat()) for row in rows],
                total=total,offset=query.offset,limit=query.limit,dataRevision=session.get(Revision,1).revision)

    @app.get('/api/v1/analytics')
    def analytics(scope:Annotated[Scope,Query()]):
        result=current_analysis(scope);return json_result((result['id'],'analytics'),result)

    @app.get('/api/v1/dashboard')
    def dashboard(scope:Annotated[Scope,Query()]):
        result=current_analysis(scope);return json_result((result['id'],'dashboard'),dict(analysis=result,dataRevision=result['dataRevision']))

    @app.get('/api/v1/analyses/{analysis_id}/sources')
    def analysis_sources(analysis_id:UUID,query:Annotated[PageQuery,Query()]):
        with db.read() as session:
            row=session.get(AnalysisRun,str(analysis_id))
            if row is None:raise DomainError('Расчёт не найден','NOT_FOUND',404)
            source=row.source_snapshot_json or []
            return dict(items=source[query.offset:query.offset+query.limit],total=len(source),offset=query.offset,limit=query.limit,
                dataRevision=row.data_revision,analysisId=row.id)

    @app.get('/api/v1/segments')
    def segments(query:Annotated[SegmentQuery,Query()]):
        result=current_analysis(scope_of(query))
        payload=dict(items=result['segments'][query.offset:query.offset+query.limit],total=len(result['segments']),
            offset=query.offset,limit=query.limit,analysisId=result['id'],dataRevision=result['dataRevision'])
        return json_result((result['id'],'segments',query.offset,query.limit),payload)

    @app.get('/api/v1/comparisons')
    def compare(query:Annotated[CompareQuery,Query()]):
        result=current_analysis(scope_of(query))
        payload=dict(items=comparisons(result,query.segment_code,query.sort_by,query.direction),
            analysisId=result['id'],dataRevision=result['dataRevision'])
        return json_result((result['id'],'comparisons',tuple(query.segment_code or []),query.sort_by,query.direction),payload)

    @app.get('/api/v1/deals')
    def deals(query:Annotated[DealQuery,Query()]):
        scope=scope_of(query);ensure_product(scope)
        return list_deals(db,query,lambda:current_analysis(scope))

    return app


app=create_app()

