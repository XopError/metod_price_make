from collections import OrderedDict
from datetime import datetime, timezone
from threading import RLock
from typing import Annotated
from uuid import UUID, uuid4
import hashlib
import json

from fastapi import APIRouter, Query
from fastapi.responses import Response
from sqlalchemy import select

from ...common.errors import DomainError
from ...common.schemas import (AdviceOutcomeIn, AdviceRequest, CompareQuery, PageQuery, PilotRequest,
                               Scope, SegmentQuery, scope_of)
from ...storage.models import AdviceOutcome, PriceAdvice
from .advisor import advise, evaluate_pilot
from .calculation import comparisons


def build_router(service, current_analysis):
    router = APIRouter(prefix='/api/v1', tags=['analytics'])
    responses=OrderedDict();response_lock=RLock()

    def json_result(key,payload):
        with response_lock:
            if key not in responses:
                responses[key]=json.dumps(payload,ensure_ascii=False,separators=(',',':'),allow_nan=False).encode()
                while len(responses)>16:responses.popitem(last=False)
            else:responses.move_to_end(key)
            content=responses[key]
        return Response(content=content,media_type='application/json')

    @router.get('/analytics')
    def analytics(scope:Annotated[Scope,Query()]):
        result=current_analysis(scope);return json_result((result['id'],'analytics'),result)

    @router.get('/dashboard')
    def dashboard(scope:Annotated[Scope,Query()]):
        result=current_analysis(scope);return json_result((result['id'],'dashboard'),dict(analysis=result,dataRevision=result['dataRevision']))

    @router.get('/analyses/{analysis_id}/sources')
    def analysis_sources(analysis_id:UUID,query:Annotated[PageQuery,Query()]):
        return service.sources(analysis_id, query)

    @router.get('/segments')
    def segments(query:Annotated[SegmentQuery,Query()]):
        result=current_analysis(scope_of(query))
        payload=dict(items=result['segments'][query.offset:query.offset+query.limit],total=len(result['segments']),
            offset=query.offset,limit=query.limit,analysisId=result['id'],dataRevision=result['dataRevision'])
        return json_result((result['id'],'segments',query.offset,query.limit),payload)

    @router.get('/comparisons')
    def compare(query:Annotated[CompareQuery,Query()]):
        result=current_analysis(scope_of(query))
        payload=dict(items=comparisons(result,query.segment_code,query.sort_by,query.direction),
            analysisId=result['id'],dataRevision=result['dataRevision'])
        return json_result((result['id'],'comparisons',tuple(query.segment_code or []),query.sort_by,query.direction),payload)

    def remember(result, key):
        if not result.get('createdAt'):
            result['createdAt'] = datetime.now(timezone.utc).isoformat().replace('+00:00', 'Z')
        with service.db.write() as (session, _revision):
            session.add(PriceAdvice(id=result['id'], scope_key=key, rule_version=result['ruleVersion'],
                method_version=result['methodVersion'], data_revision=result['dataRevision'] or 0,
                created_at=datetime.fromisoformat(result['createdAt'].replace('Z', '+00:00')), result_json=result))
        return result

    def saved(key):
        with service.db.read() as session:
            rows = session.scalars(select(PriceAdvice).where(PriceAdvice.scope_key == key).order_by(PriceAdvice.created_at.desc())).all()
            items = []
            for row in rows[:20]:
                outcomes = session.scalars(select(AdviceOutcome).where(AdviceOutcome.advice_id == row.id).order_by(AdviceOutcome.recorded_at)).all()
                item = dict(row.result_json)
                item['outcomes'] = [dict(id=item_row.id, adviceId=item_row.advice_id, finalPriceMinor=item_row.final_price_minor,
                    reason=item_row.reason, note=item_row.note, recordedAt=item_row.recorded_at.isoformat().replace('+00:00', 'Z')) for item_row in outcomes]
                items.append(item)
            return items

    @router.post('/advice')
    def create_advice(body: AdviceRequest):
        from ..sales.service import ensure_product
        ensure_product(service.db, body.scope)
        snapshot = service.db.snapshot(body.scope)
        try:
            result = advise(snapshot['deals'], body.economics.model_dump(by_alias=True), body.policy.model_dump(by_alias=True),
                            scope=body.scope.public(), revision=snapshot['revision'])
        except ValueError as exc:
            raise DomainError(str(exc)) from exc
        return remember(result, hashlib.sha256(json.dumps(body.scope.public(), ensure_ascii=False, sort_keys=True, separators=(',', ':')).encode()).hexdigest())

    @router.get('/advice')
    def list_advice(scope: Annotated[Scope, Query()]):
        from ..sales.service import ensure_product
        ensure_product(service.db, scope)
        key = hashlib.sha256(json.dumps(scope.public(), ensure_ascii=False, sort_keys=True, separators=(',', ':')).encode()).hexdigest()
        return dict(items=saved(key))

    @router.post('/advice/{advice_id}/outcome')
    def record_outcome(advice_id: UUID, body: AdviceOutcomeIn):
        with service.db.write() as (session, _revision):
            advice = session.get(PriceAdvice, str(advice_id))
            if advice is None:
                raise DomainError('Рекомендация не найдена', 'NOT_FOUND', 404)
            row = AdviceOutcome(id=str(uuid4()), advice_id=advice.id, final_price_minor=body.final_price_minor,
                                reason=body.reason, note=body.note, recorded_at=datetime.now(timezone.utc))
            session.add(row)
            session.flush()
            return dict(id=row.id, adviceId=row.advice_id, finalPriceMinor=row.final_price_minor,
                        reason=row.reason, note=row.note, recordedAt=row.recorded_at.isoformat().replace('+00:00', 'Z'))

    @router.post('/pilot-check')
    def pilot_check(body: PilotRequest):
        try:
            return evaluate_pilot([row.model_dump(by_alias=True, exclude_none=True) for row in body.rows],
                                  body.policy.model_dump(by_alias=True), body.reps, body.seed)
        except ValueError as exc:
            raise DomainError(str(exc)) from exc

    return router
