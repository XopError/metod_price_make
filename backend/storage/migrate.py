"""Idempotent numbered migration. Run: python -m backend.storage.migrate [--down]."""
import os
import sys

from sqlalchemy import Column, Integer, MetaData, Table, inspect, select

from .database import Database
from .models import (Base, Product, Revision, Segment, Client, Deal,
                       DealVersion, AnalysisRun, Idempotency, deal_dto)

DEFAULT_URL = 'postgresql+psycopg://pricing:pricing@127.0.0.1:5441/pricing'
PRODUCTS = [('service-package-a', 'Пакет услуг A'), ('service-package-b', 'Пакет услуг B')]
SEGMENTS = [('low', 'Низкая'), ('medium', 'Средняя'), ('high', 'Высокая'), ('insufficient_data', 'Недостаточно данных')]


def upgrade(engine):
    migration_engine = engine.execution_options(isolation_level='READ COMMITTED') if engine.dialect.name == 'postgresql' else engine
    with migration_engine.begin() as connection:
        if engine.dialect.name == 'postgresql':
            connection.exec_driver_sql('SELECT pg_advisory_xact_lock(742103)')
        version = Table('schema_migrations', MetaData(), Column('version', Integer, primary_key=True))
        version.create(connection, checkfirst=True)
        if not connection.scalar(select(version.c.version).where(version.c.version == 1)):
            Base.metadata.create_all(connection)
            connection.execute(Revision.__table__.insert().values(id=1, revision=0))
            connection.execute(Product.__table__.insert(), [dict(key=key, name=name) for key, name in PRODUCTS])
            connection.execute(Segment.__table__.insert(), [dict(code=code, name=name) for code, name in SEGMENTS])
            connection.execute(version.insert().values(version=1))
        if not connection.scalar(select(version.c.version).where(version.c.version == 2)):
            from types import SimpleNamespace
            additions = {
                'clients': [('search_name', "VARCHAR(360) NOT NULL DEFAULT ''")],
                'deals': [('version','INTEGER NOT NULL DEFAULT 1'), ('is_deleted','BOOLEAN NOT NULL DEFAULT FALSE'), ('updated_at','TIMESTAMP')],
                'idempotency_requests': [('response_json','JSON')],
                'analysis_runs': [('source_snapshot_json','JSON')],
            }
            for table, columns in additions.items():
                existing = {column['name'] for column in inspect(connection).get_columns(table)}
                for name, definition in columns:
                    if name not in existing:
                        connection.exec_driver_sql(f'ALTER TABLE {table} ADD COLUMN {name} {definition}')
            Base.metadata.create_all(connection)
            for row in connection.execute(select(Client.__table__)).mappings().all():
                connection.execute(Client.__table__.update().where(Client.id==row['id']).values(search_name=row['display_name'].casefold()))
            snapshots = {}
            for row in connection.execute(select(Deal.__table__)).mappings().all():
                dto=deal_dto(SimpleNamespace(**row));snapshots[row['id']]=dto
                connection.execute(DealVersion.__table__.insert().values(deal_id=row['id'],version=row['version'],action='migration',changed_at=row['created_at'],snapshot_json=dto))
            for row in connection.execute(select(AnalysisRun.__table__)).mappings().all():
                sources=[snapshots[key] for key in row['result_json']['sourceDealIds'] if key in snapshots]
                connection.execute(AnalysisRun.__table__.update().where(AnalysisRun.id==row['id']).values(source_snapshot_json=sources))
            for row in connection.execute(select(Idempotency.__table__)).mappings().all():
                connection.execute(Idempotency.__table__.update().where(Idempotency.key==row['key']).values(response_json=dict(deal=snapshots[row['deal_id']],dataRevision=row['response_revision'])))
            connection.execute(version.insert().values(version=2))
        if not connection.scalar(select(version.c.version).where(version.c.version == 3)):
            Base.metadata.create_all(connection)
            connection.execute(version.insert().values(version=3))


def downgrade(engine):
    # Explicit destructive operation; only use this command on a disposable test DB.
    with engine.begin() as connection:
        Base.metadata.drop_all(connection)
        if inspect(connection).has_table('schema_migrations'):
            connection.exec_driver_sql('DROP TABLE schema_migrations')


if __name__ == '__main__':
    db = Database(os.getenv('DATABASE_URL', DEFAULT_URL))
    if '--down' in sys.argv:
        if os.getenv('ALLOW_TEST_DB_RESET') != 'yes':
            raise SystemExit('Set ALLOW_TEST_DB_RESET=yes only for a disposable test database')
        downgrade(db.engine)
    else:
        upgrade(db.engine)
    print('Migration complete')
