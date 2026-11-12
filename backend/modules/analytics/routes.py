from collections import OrderedDict
from threading import RLock
from typing import Annotated
from uuid import UUID
import json

from fastapi import APIRouter, Query
from fastapi.responses import Response

from ...common.schemas import CompareQuery, PageQuery, Scope, SegmentQuery, scope_of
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

    return router
