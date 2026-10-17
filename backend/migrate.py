"""Idempotent numbered migration. Run: python -m backend.migrate [--down]."""
import os
import sys

from sqlalchemy import Column, Integer, MetaData, Table, inspect, select

from .database import Base, Database, Product, Revision, Segment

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
        if connection.scalar(select(version.c.version).where(version.c.version == 1)):
            return
        Base.metadata.create_all(connection)
        connection.execute(Revision.__table__.insert().values(id=1, revision=0))
        connection.execute(Product.__table__.insert(), [dict(key=key, name=name) for key, name in PRODUCTS])
        connection.execute(Segment.__table__.insert(), [dict(code=code, name=name) for code, name in SEGMENTS])
        connection.execute(version.insert().values(version=1))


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
