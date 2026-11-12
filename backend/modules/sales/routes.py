from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Header, Query

from ...common.schemas import ClientCreate, ClientQuery, DealCreate, DealQuery, DealUpdate, EmptyQuery, VersionQuery, scope_of
from .service import (change_deal, create_client, create_deal, deal_history as read_deal_history,
                      ensure_product, list_clients, list_deals, list_products)


def build_router(db, read_analysis):
    router = APIRouter(prefix='/api/v1', tags=['sales'])

    @router.get('/products')
    def products(query:Annotated[EmptyQuery,Query()]):
        return list_products(db)

    @router.get('/clients')
    def clients(query:Annotated[ClientQuery,Query()]):
        return list_clients(db, query)

    @router.post('/clients',status_code=201)
    def client_create(body:ClientCreate):return create_client(db,body)

    @router.post('/deals',status_code=201)
    def deal_create(body:DealCreate,idempotency_key:Annotated[str,Header(alias='Idempotency-Key')]):
        return create_deal(db,body,idempotency_key)

    @router.put('/deals/{deal_id}')
    def deal_update(deal_id:UUID,body:DealUpdate):return change_deal(db,str(deal_id),body.expected_version,body)

    @router.delete('/deals/{deal_id}')
    def deal_delete(deal_id:UUID,query:Annotated[VersionQuery,Query()]):
        return change_deal(db,str(deal_id),query.expected_version)

    @router.get('/deals/{deal_id}/history')
    def deal_history(deal_id:UUID):
        return read_deal_history(db, deal_id)

    @router.get('/deals')
    def deals(query:Annotated[DealQuery,Query()]):
        scope = scope_of(query)
        ensure_product(db, scope)
        return list_deals(db, query, lambda: read_analysis(scope))

    return router
