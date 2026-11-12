"""Generate benchmark data only in an empty, explicitly named test database."""
import argparse
from datetime import date, datetime, timezone
from uuid import uuid4
from sqlalchemy import func, select
from sqlalchemy.engine import make_url
from backend.storage.database import Database
from backend.storage.models import Client,Deal,DealVersion,deal_dto

def populate(url,count=10000):
    if make_url(url).database!='pricing_test_load':raise ValueError('Only pricing_test_load is allowed')
    db=Database(url);db.initialize()
    with db.write() as (session,revision):
        if session.scalar(select(func.count()).select_from(Deal)) or session.scalar(select(func.count()).select_from(Client)):
            raise ValueError('The benchmark database must be empty; no existing data are changed')
        clients=[str(uuid4()) for _ in range(100)]
        session.add_all(Client(id=cid,display_name=f'Test client {i}',search_name=f'test client {i}') for i,cid in enumerate(clients));session.flush()
        now=datetime.now(timezone.utc)
        for i in range(count):
            row=Deal(id=str(uuid4()),client_id=clients[i%100],product_key='service-package-a',term_months=12,currency='RUB',
                price_minor=1000000+(i%3)*1500000,outcome='purchase' if i%7<4 else 'refusal',occurred_on=date(2026,9,1),comment='Synthetic load test',created_at=now,updated_at=now,version=1,is_deleted=False)
            session.add(row);session.flush()
            session.add(DealVersion(deal_id=row.id,version=1,action='seed',changed_at=now,snapshot_json=deal_dto(row)))
        revision.revision=1
    db.engine.dispose()
if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--url',required=True);parser.add_argument('--count',type=int,default=10000)
    args=parser.parse_args()
    if not 1<=args.count<=100000:parser.error('count: 1..100000')
    populate(args.url,args.count);print(f'Created {args.count} synthetic deals in pricing_test_load')
