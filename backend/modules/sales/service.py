"""Participant 2: transactional CRUD and revision changes."""
import hashlib
import json
import re
from datetime import datetime,timezone
from uuid import uuid4

from sqlalchemy import func,select
from sqlalchemy.exc import OperationalError

from ...storage.models import (Client,Deal,DealVersion,Idempotency,Product,
                       Revision,client_dto,deal_dto)
from ...common.errors import DomainError
from ..audit.service import audit


def retry_write(operation):
    for attempt in range(5):
        try:return operation()
        except OperationalError as exc:
            if getattr(exc.orig,'sqlstate',None)!='40001' or attempt==4:raise


def validate_relations(session,payload):
    if session.get(Client,payload['client_id']) is None:raise DomainError('Клиент не найден',path='clientId')
    if session.get(Product,payload['product_key']) is None:raise DomainError('Пакет не найден',path='productKey')


def create_client(db,body):
    def operation():
        with db.write() as (session,revision):
            if session.scalar(select(Client.id).where(Client.search_name==body.display_name.casefold()).limit(1)):
                raise DomainError('Клиент с таким именем уже существует','DUPLICATE_CLIENT',409,'displayName')
            row=Client(id=str(uuid4()),display_name=body.display_name,search_name=body.display_name.casefold())
            session.add(row);revision.revision+=1
            audit(session,'client.created',row.id,revision.revision)
            return dict(client=client_dto(row),dataRevision=revision.revision)
    return retry_write(operation)


def create_deal(db,body,key):
    if not re.fullmatch(r'[\x21-\x7e]{1,128}',key):raise DomainError('Нужен ключ повторной отправки из 1–128 ASCII-символов')
    payload=body.model_dump(mode='json',by_alias=True)
    digest=hashlib.sha256(json.dumps(payload,sort_keys=True,ensure_ascii=False).encode()).hexdigest()
    def operation():
        with db.write() as (session,revision):
            existing=session.get(Idempotency,key)
            if existing:
                if existing.payload_hash!=digest:raise DomainError('Этот ключ уже использован для другой сделки','IDEMPOTENCY_CONFLICT',409)
                return existing.response_json
            values=body.model_dump();values['client_id']=str(values['client_id']);validate_relations(session,values)
            now=datetime.now(timezone.utc)
            row=Deal(id=str(uuid4()),**values,created_at=now,updated_at=now,version=1,is_deleted=False)
            session.add(row);session.flush();revision.revision+=1
            dto=deal_dto(row);response=dict(deal=dto,dataRevision=revision.revision)
            session.add(DealVersion(deal_id=row.id,version=1,action='created',changed_at=now,snapshot_json=dto))
            session.add(Idempotency(key=key,payload_hash=digest,deal_id=row.id,response_revision=revision.revision,response_json=response))
            audit(session,'deal.created',row.id,revision.revision)
            return response
    return retry_write(operation)


def change_deal(db,deal_id,expected_version,body=None):
    def operation():
        with db.write() as (session,revision):
            row=session.get(Deal,str(deal_id))
            if row is None or row.is_deleted:raise DomainError('Сделка не найдена','NOT_FOUND',404)
            if row.version!=expected_version:raise DomainError('Сделка уже изменена. Обновите данные перед сохранением.','VERSION_CONFLICT',409)
            if body:
                values=body.model_dump(exclude={'expected_version'});values['client_id']=str(values['client_id']);validate_relations(session,values)
                for name,value in values.items():setattr(row,name,value)
            else:row.is_deleted=True
            row.version+=1;row.updated_at=datetime.now(timezone.utc);revision.revision+=1
            dto=deal_dto(row);action='updated' if body else 'deleted'
            session.add(DealVersion(deal_id=row.id,version=row.version,action=action,changed_at=row.updated_at,snapshot_json=dto))
            audit(session,'deal.'+action,row.id,revision.revision)
            return dict(deal=dto,dataRevision=revision.revision) if body else dict(deletedId=row.id,dataRevision=revision.revision)
    return retry_write(operation)


def list_deals(db,query,analysis_reader):
    for attempt in range(5):
        analysis=analysis_reader() if query.segment_code else None
        with db.read() as session:
            revision=session.get(Revision,1).revision
            if analysis and analysis['dataRevision']!=revision:continue
            conditions=[Deal.is_deleted.is_(False),Deal.product_key==query.product_key,
                Deal.term_months==query.term_months,Deal.currency==query.currency]
            if query.date_from:conditions.append(Deal.occurred_on>=query.date_from)
            if query.date_to:conditions.append(Deal.occurred_on<=query.date_to)
            if query.outcome:conditions.append(Deal.outcome==query.outcome)
            if query.price_from_minor is not None:conditions.append(Deal.price_minor>=query.price_from_minor)
            if query.price_to_minor is not None:conditions.append(Deal.price_minor<=query.price_to_minor)
            if query.search:conditions.append(Client.search_name.contains(query.search.casefold(),autoescape=True))
            if analysis:conditions.append(Deal.client_id.in_([r['clientId'] for r in analysis['segments'] if r['code']==query.segment_code]))
            base=select(Deal).join(Client).where(*conditions)
            total=session.scalar(select(func.count()).select_from(base.subquery()))
            field={'occurredOn':Deal.occurred_on,'createdAt':Deal.created_at,'priceMinor':Deal.price_minor,'client':Client.search_name,'outcome':Deal.outcome}[query.sort_by]
            order=field.desc() if query.direction=='desc' else field.asc()
            rows=session.scalars(base.order_by(order,Deal.created_at.desc(),Deal.id.asc()).offset(query.offset).limit(query.limit))
            return dict(items=[deal_dto(row) for row in rows],total=total,offset=query.offset,limit=query.limit,dataRevision=revision)
    raise DomainError('Данные меняются. Повторите запрос.','DATA_CHANGED',409)


def ensure_product(db, scope):
    if scope.product_key not in db.product_keys:
        raise DomainError('Неизвестный пакет услуг', path='productKey')


def list_products(db):
    with db.read() as session:
        return dict(items=[dict(key=p.key,name=p.name) for p in session.scalars(select(Product).order_by(Product.key))],
            dataRevision=session.get(Revision,1).revision)


def list_clients(db, query):
    with db.read() as session:
        base=select(Client).where(Client.search_name.contains(query.search.casefold(),autoescape=True))
        total=session.scalar(select(func.count()).select_from(base.subquery()))
        rows=session.scalars(base.order_by(Client.id).offset(query.offset).limit(query.limit))
        return dict(items=[client_dto(row) for row in rows],total=total,offset=query.offset,limit=query.limit,
            dataRevision=session.get(Revision,1).revision)


def deal_history(db, deal_id):
    with db.read() as session:
        if session.get(Deal,str(deal_id)) is None:raise DomainError('Сделка не найдена','NOT_FOUND',404)
        rows=session.scalars(select(DealVersion).where(DealVersion.deal_id==str(deal_id)).order_by(DealVersion.version))
        return dict(items=[dict(version=row.version,action=row.action,changedAt=row.changed_at.isoformat(),deal=row.snapshot_json) for row in rows])
