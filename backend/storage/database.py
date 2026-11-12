import json
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path
from threading import RLock

from sqlalchemy import create_engine, event, select
from sqlalchemy.orm import Session
from sqlalchemy.exc import OperationalError

from .models import Client, Deal, DealVersion, Product, Revision, deal_dto

class Database:
    def __init__(self, url):
        options = {'connect_args': {'check_same_thread': False}} if url.startswith('sqlite') else {'isolation_level': 'REPEATABLE READ', 'pool_pre_ping': True}
        self.engine = create_engine(url, **options)
        self.write_lock = RLock()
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
        from ..common.schemas import DealCreate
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
