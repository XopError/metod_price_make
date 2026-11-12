from typing import Annotated

from fastapi import APIRouter, Query

from ...common.schemas import PageQuery
from .service import list_activity


def build_router(db):
    router = APIRouter(prefix='/api/v1', tags=['activity'])

    @router.get('/activity')
    def activity(query: Annotated[PageQuery, Query()]):
        return list_activity(db, query)

    return router
