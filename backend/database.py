import json
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path
from threading import RLock
from uuid import uuid4

from sqlalchemy import (BigInteger, Boolean, CheckConstraint, Date, DateTime, ForeignKey,
                        Index, Integer, JSON, String, UniqueConstraint, Uuid,
                        create_engine, event, select)
from sqlalchemy.orm import DeclarativeBase, Mapped, Session, mapped_column
from sqlalchemy.exc import OperationalError


class Base(DeclarativeBase):
    pass


class Client(Base):
    __tablename__ = 'clients'
    id: Mapped[str] = mapped_column(Uuid(as_uuid=False), primary_key=True)
    display_name: Mapped[str] = mapped_column(String(120))
    search_name: Mapped[str] = mapped_column(String(360), default='', server_default='', index=True)


class Product(Base):
    __tablename__ = 'products'
    key: Mapped[str] = mapped_column(String(64), primary_key=True)
    name: Mapped[str] = mapped_column(String(120))


class Deal(Base):
    __tablename__ = 'deals'
    id: Mapped[str] = mapped_column(Uuid(as_uuid=False), primary_key=True)
    client_id: Mapped[str] = mapped_column(ForeignKey('clients.id'), index=True)
    product_key: Mapped[str] = mapped_column(ForeignKey('products.key'))
    term_months: Mapped[int] = mapped_column(Integer)
    currency: Mapped[str] = mapped_column(String(3))
    price_minor: Mapped[int] = mapped_column(BigInteger)
    outcome: Mapped[str] = mapped_column(String(10))
    occurred_on: Mapped[datetime] = mapped_column(Date)
    comment: Mapped[str] = mapped_column(String(1000), default='')
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    updated_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    version: Mapped[int] = mapped_column(Integer, default=1, server_default='1')
    is_deleted: Mapped[bool] = mapped_column(Boolean, default=False, server_default='false', index=True)
    __table_args__ = (
        CheckConstraint('price_minor BETWEEN 1 AND 1000000000000'),
        CheckConstraint('term_months BETWEEN 1 AND 120'),
        CheckConstraint("currency = 'RUB'"),
        CheckConstraint("outcome IN ('purchase','refusal')"),
        Index('ix_deal_scope', 'product_key', 'term_months', 'currency', 'occurred_on'),
        Index('ix_deal_outcome_price', 'outcome', 'price_minor'),
    )


class Revision(Base):
    __tablename__ = 'dataset_revision'
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    revision: Mapped[int] = mapped_column(BigInteger, default=0)
    __table_args__ = (CheckConstraint('id = 1'),)


class Idempotency(Base):
    __tablename__ = 'idempotency_requests'
    key: Mapped[str] = mapped_column(String(128), primary_key=True)
    payload_hash: Mapped[str] = mapped_column(String(64))
    deal_id: Mapped[str] = mapped_column(ForeignKey('deals.id'))
    response_revision: Mapped[int] = mapped_column(BigInteger)
    response_json: Mapped[dict | None] = mapped_column(JSON, nullable=True)


class DealVersion(Base):
    __tablename__ = 'deal_versions'
    deal_id: Mapped[str] = mapped_column(ForeignKey('deals.id'), primary_key=True)
    version: Mapped[int] = mapped_column(Integer, primary_key=True)
    action: Mapped[str] = mapped_column(String(20))
    changed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    snapshot_json: Mapped[dict] = mapped_column(JSON)


class AuditEvent(Base):
    __tablename__ = 'audit_events'
    id: Mapped[str] = mapped_column(Uuid(as_uuid=False), primary_key=True)
    action: Mapped[str] = mapped_column(String(40))
    entity_id: Mapped[str] = mapped_column(String(64))
    data_revision: Mapped[int] = mapped_column(BigInteger)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))


class AnalysisRun(Base):
    __tablename__ = 'analysis_runs'
    id: Mapped[str] = mapped_column(Uuid(as_uuid=False), primary_key=True)
    scope_key: Mapped[str] = mapped_column(String(64))
    data_revision: Mapped[int] = mapped_column(BigInteger)
    method_version: Mapped[str] = mapped_column(String(30))
    result_json: Mapped[dict] = mapped_column(JSON)
    source_snapshot_json: Mapped[list | None] = mapped_column(JSON, nullable=True)
    __table_args__ = (UniqueConstraint('scope_key', 'data_revision', 'method_version'),)


class AnalysisSource(Base):
    __tablename__ = 'analysis_sources'
    analysis_id: Mapped[str] = mapped_column(ForeignKey('analysis_runs.id'), primary_key=True)
    deal_id: Mapped[str] = mapped_column(ForeignKey('deals.id'), primary_key=True)


class Segment(Base):
    __tablename__ = 'segments'
    code: Mapped[str] = mapped_column(String(30), primary_key=True)
    name: Mapped[str] = mapped_column(String(100))


class ClientSegment(Base):
    __tablename__ = 'client_segments'
    analysis_id: Mapped[str] = mapped_column(ForeignKey('analysis_runs.id'), primary_key=True)
    client_id: Mapped[str] = mapped_column(ForeignKey('clients.id'), primary_key=True)
    segment_code: Mapped[str] = mapped_column(ForeignKey('segments.code'))
    result_json: Mapped[dict] = mapped_column(JSON)
    __table_args__ = (Index('ix_segment_lookup', 'analysis_id', 'segment_code', 'client_id'),)


def client_dto(row):
    return {'id': row.id, 'displayName': row.display_name}


def deal_dto(row):
    created = row.created_at.replace(tzinfo=timezone.utc) if row.created_at.tzinfo is None else row.created_at
    return dict(id=row.id, clientId=row.client_id, productKey=row.product_key,
                termMonths=row.term_months, currency=row.currency, priceMinor=row.price_minor,
                outcome=row.outcome, occurredOn=row.occurred_on.isoformat(),
                comment=row.comment, createdAt=created.isoformat().replace('+00:00', 'Z'),
                version=row.version or 1,
                updatedAt=(row.updated_at or created).replace(tzinfo=timezone.utc).isoformat().replace('+00:00', 'Z'))


class Database:
    def __init__(self, url):
        options = {'connect_args': {'check_same_thread': False}} if url.startswith('sqlite') else {'isolation_level': 'REPEATABLE READ', 'pool_pre_ping': True}
        self.engine = create_engine(url, **options)
        self.write_lock = RLock()
        from collections import OrderedDict
        self.analysis_cache = OrderedDict()
        self.cache_lock = RLock()
        self.product_keys = set()
        if url.startswith('sqlite'):
            @event.listens_for(self.engine, 'connect')
            def sqlite_fk(connection, _):
                connection.execute('PRAGMA foreign_keys=ON')

    @contextmanager
    def read(self):
        with Session(self.engine) as session, session.begin():
            yield session

    @contextmanager
    def write(self):
        with self.write_lock, Session(self.engine) as session, session.begin():
            revision = session.scalar(select(Revision).where(Revision.id == 1).with_for_update())
            if revision is None:
                raise RuntimeError('Сначала выполните миграции')
            yield session, revision

    def initialize(self, seed=False):
        from .migrate import upgrade
        upgrade(self.engine)
        with self.read() as session:
            self.product_keys = set(session.scalars(select(Product.key)))
        if seed:
            for attempt in range(5):
                try:
                    self.seed()
                    break
                except OperationalError as exc:
                    if getattr(exc.orig, 'sqlstate', None) != '40001' or attempt == 4:
                        raise

    def seed(self):
        from .schemas import DealCreate
        fixture = json.loads(Path(__file__).with_name('fixture.json').read_text(encoding='utf-8'))
        with self.write() as (session, revision):
            if session.scalar(select(Client.id).limit(1)):
                return
            for row in fixture['clients']:
                session.add(Client(id=row['id'], display_name=row['displayName'], search_name=row['displayName'].casefold()))
            session.flush()
            for row in fixture['deals']:
                parsed = DealCreate.model_validate({k: v for k, v in row.items() if k not in ('id', 'createdAt')})
                deal = Deal(id=row['id'], **parsed.model_dump(exclude={'client_id'}), client_id=str(parsed.client_id), created_at=datetime.fromisoformat(row['createdAt'].replace('Z', '+00:00')), version=1, is_deleted=False)
                session.add(deal)
                session.flush()
                session.add(DealVersion(deal_id=deal.id,version=1,action='seed',changed_at=deal.created_at,snapshot_json=deal_dto(deal)))
            revision.revision += 1

    def snapshot(self, scope):
        with self.read() as session:
            revision = session.get(Revision, 1).revision
            statement = select(Deal).where(Deal.product_key == scope.product_key,
                Deal.term_months == scope.term_months, Deal.currency == scope.currency, Deal.is_deleted.is_(False))
            if scope.date_from:
                statement = statement.where(Deal.occurred_on >= scope.date_from)
            if scope.date_to:
                statement = statement.where(Deal.occurred_on <= scope.date_to)
            return {'revision': revision, 'deals': [deal_dto(row) for row in session.scalars(statement.order_by(Deal.id))]}
