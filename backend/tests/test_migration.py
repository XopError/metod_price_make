"""Upgrade an actual v1-shaped database, including persisted responses/results."""
from datetime import date, datetime, timezone
from uuid import uuid4

from sqlalchemy import Column, MetaData, Table, create_engine, inspect, select

from backend.storage.models import Base, Client, Deal, DealVersion, AnalysisRun, Idempotency, Revision
from backend.storage.migrate import upgrade


def test_upgrade_v1_preserves_existing_data_and_is_repeatable(tmp_path):
    engine=create_engine('sqlite:///'+str(tmp_path/'legacy.db'))
    metadata=MetaData()
    added={'clients':{'search_name'},'deals':{'version','is_deleted','updated_at'},
           'idempotency_requests':{'response_json'},'analysis_runs':{'source_snapshot_json'}}
    for table in Base.metadata.sorted_tables:
        if table.name in {'deal_versions','audit_events'}:continue
        Table(table.name,metadata,*[Column(column.name,column.type,primary_key=column.primary_key,
              nullable=column.nullable) for column in table.columns if column.name not in added.get(table.name,set())])
    metadata.create_all(engine)
    cid,did,aid=str(uuid4()),str(uuid4()),str(uuid4())
    now=datetime.now(timezone.utc)
    with engine.begin() as connection:
        connection.exec_driver_sql('CREATE TABLE schema_migrations (version INTEGER PRIMARY KEY)')
        connection.exec_driver_sql('INSERT INTO schema_migrations VALUES (1)')
        connection.execute(metadata.tables['dataset_revision'].insert().values(id=1,revision=9))
        connection.execute(metadata.tables['clients'].insert().values(id=cid,display_name='Клиент Старый'))
        connection.execute(metadata.tables['products'].insert().values(key='service-package-a',name='A'))
        connection.execute(metadata.tables['deals'].insert().values(id=did,client_id=cid,product_key='service-package-a',
            term_months=12,currency='RUB',price_minor=1550030,outcome='purchase',occurred_on=date(2026,9,1),comment='До миграции',created_at=now))
        connection.execute(metadata.tables['analysis_runs'].insert().values(id=aid,scope_key='legacy',data_revision=9,
            method_version='demo-v1',result_json={'sourceDealIds':[did]}))
        connection.execute(metadata.tables['idempotency_requests'].insert().values(key='old-request',payload_hash='old',deal_id=did,response_revision=9))
    upgrade(engine)
    upgrade(engine)
    with engine.connect() as connection:
        assert connection.scalar(select(Revision.revision))==9
        assert connection.scalar(select(Client.search_name))=='клиент старый'
        assert connection.scalar(select(Deal.price_minor))==1550030
        assert connection.scalar(select(Deal.version))==1
        snapshot=connection.scalar(select(DealVersion.snapshot_json))
        assert snapshot['id']==did and snapshot['comment']=='До миграции'
        assert connection.scalar(select(AnalysisRun.source_snapshot_json))==[snapshot]
        assert connection.scalar(select(Idempotency.response_json))=={'deal':snapshot,'dataRevision':9}
        assert connection.exec_driver_sql('SELECT COUNT(*) FROM deal_versions').scalar()==1
        assert connection.exec_driver_sql('SELECT MAX(version) FROM schema_migrations').scalar()==3
    engine.dispose()
