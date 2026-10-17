"""mkirillr / #5: validated client/deal API; #7 read endpoints."""
import hashlib
import json
import logging
import os
import re
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from typing import Annotated
from uuid import uuid4

from fastapi import FastAPI, Header, Query, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from sqlalchemy import select
from sqlalchemy.exc import OperationalError

from .analytics import comparisons, get_analysis
from .database import Client, Database, Deal, Idempotency, Product, Revision, client_dto, deal_dto
from .migrate import DEFAULT_URL
from .schemas import (ClientCreate, ClientQuery, CompareQuery, DealCreate, DealQuery,
                      EmptyQuery, Scope, SegmentQuery, scope_of)


class DomainError(Exception):
    def __init__(self, message, code='VALIDATION_ERROR', status=422, path=''):
        self.message, self.code, self.status, self.path = message, code, status, path


def create_app(database_url=None, seed=False):
    db = Database(database_url or os.getenv('DATABASE_URL', DEFAULT_URL))

    @asynccontextmanager
    async def lifespan(app):
        db.initialize(seed=seed or os.getenv('SEED_DEMO') == 'true')
        yield
        db.engine.dispose()

    app = FastAPI(title='Методика ценообразования', version='1.0.0', lifespan=lifespan)
    app.state.db = db

    def error(request, status, code, message, fields=None):
        return JSONResponse(status_code=status, content={'error': dict(code=code, message=message,
            fields=fields or [], requestId=getattr(request.state, 'request_id', str(uuid4())))})

    @app.middleware('http')
    async def request_id(request, call_next):
        request.state.request_id = str(uuid4())
        try:
            response = await call_next(request)
        except Exception:
            logging.exception('Request failed: %s', request.state.request_id)
            response = error(request, 500, 'INTERNAL_ERROR', 'Не удалось выполнить запрос')
        response.headers['X-Request-Id'] = request.state.request_id
        return response

    @app.exception_handler(RequestValidationError)
    async def validation(request, exc):
        fields = [dict(path='.'.join(map(str, row['loc'][1:])), code=row['type'], message=row['msg']) for row in exc.errors()]
        return error(request, 422, 'VALIDATION_ERROR', 'Проверьте заполненные поля', fields)

    @app.exception_handler(DomainError)
    async def domain_error(request, exc):
        return error(request, exc.status, exc.code, exc.message,
            [dict(path=exc.path, code=exc.code, message=exc.message)] if exc.path else [])

    def ensure_product(scope):
        with db.read() as session:
            if session.get(Product, scope.product_key) is None:
                raise DomainError('Неизвестный пакет услуг', path='productKey')

    def current_analysis(scope):
        ensure_product(scope)
        # PostgreSQL may abort a concurrent repeatable-read writer; retry a fresh transaction.
        for attempt in range(3):
            try:
                return get_analysis(db, scope)
            except OperationalError as exc:
                if getattr(exc.orig, 'sqlstate', None) != '40001' or attempt == 2:
                    raise

    @app.get('/api/v1/health')
    def health():
        with db.read() as session:
            return dict(status='ok', dataRevision=session.get(Revision, 1).revision)

    @app.get('/api/v1/products')
    def products(query: Annotated[EmptyQuery, Query()]):
        with db.read() as session:
            return dict(items=[dict(key=p.key, name=p.name) for p in session.scalars(select(Product).order_by(Product.key))],
                        dataRevision=session.get(Revision, 1).revision)

    @app.get('/api/v1/clients')
    def clients(query: Annotated[ClientQuery, Query()]):
        with db.read() as session:
            rows = [client_dto(c) for c in session.scalars(select(Client).order_by(Client.id))]
            rows = [r for r in rows if query.search.casefold() in r['displayName'].casefold()]
            return dict(items=rows[query.offset:query.offset+query.limit], total=len(rows),
                offset=query.offset, limit=query.limit, dataRevision=session.get(Revision, 1).revision)

    @app.post('/api/v1/clients', status_code=201)
    def create_client(body: ClientCreate):
        for attempt in range(3):
            try:
                with db.write() as (session, revision):
                    row = Client(id=str(uuid4()), display_name=body.display_name)
                    session.add(row)
                    revision.revision += 1
                    return dict(client=client_dto(row), dataRevision=revision.revision)
            except OperationalError as exc:
                if getattr(exc.orig, 'sqlstate', None) != '40001' or attempt == 2:
                    raise

    @app.post('/api/v1/deals', status_code=201)
    def create_deal(body: DealCreate, idempotency_key: Annotated[str, Header(alias='Idempotency-Key')]):
        if not re.fullmatch(r'[\x21-\x7e]{1,128}', idempotency_key):
            raise DomainError('Нужен Idempotency-Key из 1–128 печатных ASCII-символов')
        payload = body.model_dump(mode='json', by_alias=True)
        digest = hashlib.sha256(json.dumps(payload, sort_keys=True, ensure_ascii=False).encode()).hexdigest()
        for attempt in range(3):
            try:
                with db.write() as (session, revision):
                    existing = session.get(Idempotency, idempotency_key)
                    if existing:
                        if existing.payload_hash != digest:
                            raise DomainError('Этот ключ уже использован для другой сделки', 'IDEMPOTENCY_CONFLICT', 409)
                        return dict(deal=deal_dto(session.get(Deal, existing.deal_id)), dataRevision=existing.response_revision)
                    if session.get(Client, str(body.client_id)) is None:
                        raise DomainError('Клиент не найден', path='clientId')
                    if session.get(Product, body.product_key) is None:
                        raise DomainError('Пакет не найден', path='productKey')
                    row = Deal(id=str(uuid4()), **body.model_dump(exclude={'client_id'}),
                               client_id=str(body.client_id), created_at=datetime.now(timezone.utc))
                    session.add(row)
                    session.flush()
                    revision.revision += 1
                    session.add(Idempotency(key=idempotency_key, payload_hash=digest, deal_id=row.id, response_revision=revision.revision))
                    return dict(deal=deal_dto(row), dataRevision=revision.revision)
            except OperationalError as exc:
                if getattr(exc.orig, 'sqlstate', None) != '40001' or attempt == 2:
                    raise

    @app.get('/api/v1/analytics')
    def analytics(scope: Annotated[Scope, Query()]):
        return current_analysis(scope)

    @app.get('/api/v1/dashboard')
    def dashboard(scope: Annotated[Scope, Query()]):
        result = current_analysis(scope)
        return dict(analysis=result, dataRevision=result['dataRevision'])

    @app.get('/api/v1/segments')
    def segments(query: Annotated[SegmentQuery, Query()]):
        result = current_analysis(scope_of(query))
        return dict(items=result['segments'][query.offset:query.offset+query.limit], total=len(result['segments']),
            offset=query.offset, limit=query.limit, analysisId=result['id'], dataRevision=result['dataRevision'])

    @app.get('/api/v1/comparisons')
    def compare(query: Annotated[CompareQuery, Query()]):
        result = current_analysis(scope_of(query))
        return dict(items=comparisons(result, query.segment_code, query.sort_by, query.direction),
                    analysisId=result['id'], dataRevision=result['dataRevision'])

    @app.get('/api/v1/deals')
    def deals(query: Annotated[DealQuery, Query()]):
        scope = scope_of(query)
        ensure_product(scope)
        # Filter and segment one snapshot, even when another writer commits during this request.
        from .analytics import analyze
        snapshot = db.snapshot(scope)
        result = analyze(snapshot['deals'], scope.public(), snapshot['revision'])
        assignment = {r['clientId']: r['code'] for r in result['segments']}
        with db.read() as session:
            names = {c.id: c.display_name.casefold() for c in session.scalars(select(Client))}
        rows = [d for d in snapshot['deals'] if (not query.outcome or d['outcome'] == query.outcome)
            and (not query.segment_code or assignment[d['clientId']] == query.segment_code)
            and query.search.casefold() in names[d['clientId']]
            and (query.price_from_minor is None or d['priceMinor'] >= query.price_from_minor)
            and (query.price_to_minor is None or d['priceMinor'] <= query.price_to_minor)]
        rows.sort(key=lambda d: d['id'])
        rows.sort(key=lambda d: (d['occurredOn'], d['createdAt']), reverse=True)
        return dict(items=rows[query.offset:query.offset+query.limit], total=len(rows),
                    offset=query.offset, limit=query.limit, dataRevision=snapshot['revision'])

    return app


app = create_app()
