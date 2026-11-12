import json
import os
from concurrent.futures import ThreadPoolExecutor
from copy import deepcopy
from datetime import date, timedelta
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import inspect, select
from sqlalchemy.exc import IntegrityError

from backend.modules.analytics.calculation import analyze, comparisons
from backend.storage.models import AnalysisRun, Deal, Revision
from backend.storage.database import Database
from backend.main import create_app
from backend.storage.migrate import downgrade, upgrade
from backend.common.schemas import Scope
from backend.modules.analytics.segmentation import segment_clients

SCOPE = dict(productKey='service-package-a', termMonths=12, currency='RUB')
FIXTURE = json.loads((Path(__file__).parents[1] / 'storage' / 'fixture.json').read_text(encoding='utf-8'))


@pytest.fixture
def client(tmp_path):
    # PostgreSQL integration is opt-in and must target an explicitly named test database.
    url = os.getenv('TEST_DATABASE_URL', f'sqlite:///{tmp_path / "test.db"}')
    if os.getenv('TEST_DATABASE_URL') and not url.rsplit('/', 1)[-1].startswith('pricing_test'):
        raise RuntimeError('TEST_DATABASE_URL must use a disposable pricing_test* database')
    app = create_app(url, seed=True)
    if os.getenv('TEST_DATABASE_URL'):
        downgrade(app.state.db.engine)
    with TestClient(app) as connection:
        yield connection


def body(**changes):
    return dict(clientId=FIXTURE['clients'][0]['id'], productKey='service-package-a', termMonths=12,
                currency='RUB', priceMinor=1500000, outcome='purchase', occurredOn='2026-09-01', **changes)


def test_all_read_endpoints_and_query_validation(client):
    for endpoint in ['analytics', 'dashboard', 'deals', 'segments', 'comparisons']:
        response = client.get('/api/v1/'+endpoint, params=SCOPE)
        assert response.status_code == 200, response.text
    assert client.get('/api/v1/products').status_code == 200
    assert client.get('/api/v1/clients').json()['total'] == 4
    assert client.get('/api/v1/analytics', params={**SCOPE, 'outcome':'purchase'}).status_code == 422
    assert client.get('/api/v1/analytics', params={**SCOPE, 'productKey':'missing'}).status_code == 422
    assert client.get('/api/v1/analytics', params={**SCOPE, 'dateFrom':'2026-10-02','dateTo':'2026-10-01'}).status_code == 422
    assert client.get('/api/v1/analytics', params={**SCOPE, 'dateFrom':'0'}).status_code == 422
    assert client.post('/api/v1/deals',json={**body(),'occurredOn':0},headers={'Idempotency-Key':'numeric-date'}).status_code == 422
    assert client.get('/api/v1/deals', params={**SCOPE,'priceFromMinor':1000000}).status_code == 200


@pytest.mark.parametrize('field,value', [('priceMinor',0),('priceMinor',-1),('priceMinor',1.5),('priceMinor',True),('priceMinor','100'),('outcome','pending'),('termMonths',False),('occurredOn','2026-02-30'),('occurredOn',(date.today()+timedelta(days=2)).isoformat()),('clientId','bad'),('clientId','71000000-0000-4000-8000-999999999999'),('productKey','missing'),('extra','field')])
def test_invalid_input_rolls_back(client,field,value):
    before=client.get('/api/v1/health').json()['dataRevision']
    payload=body();payload[field]=value
    response=client.post('/api/v1/deals',json=payload,headers={'Idempotency-Key':'invalid'})
    assert response.status_code == 422, response.text
    assert response.json()['error']['code']=='VALIDATION_ERROR'
    assert client.get('/api/v1/health').json()['dataRevision']==before


def test_idempotency_and_refresh(client):
    old=client.get('/api/v1/analytics',params=SCOPE).json()
    first=client.post('/api/v1/deals',json=body(),headers={'Idempotency-Key':'same-key'})
    second=client.post('/api/v1/deals',json=body(),headers={'Idempotency-Key':'same-key'})
    assert first.status_code==201 and first.json()==second.json()
    conflict=body();conflict['priceMinor']=1700000
    assert client.post('/api/v1/deals',json=conflict,headers={'Idempotency-Key':'same-key'}).status_code==409
    new=client.get('/api/v1/analytics',params=SCOPE).json()
    assert new['summary']['dealsCount']==old['summary']['dealsCount']+1
    assert new['id']!=old['id'] and new['dataRevision']==old['dataRevision']+1
    with client.app.state.db.read() as session:
        assert session.get(AnalysisRun,old['id']).result_json==old


def test_concurrent_duplicate(client):
    def post(_):
        return client.post('/api/v1/deals',json=body(),headers={'Idempotency-Key':'parallel'})
    with ThreadPoolExecutor(max_workers=5) as pool:
        responses=list(pool.map(post,range(5)))
    assert all(r.status_code==201 for r in responses), [r.text for r in responses]
    assert len({r.json()['deal']['id'] for r in responses})==1


def test_filter_and_page_contract(client):
    response=client.get('/api/v1/deals',params={**SCOPE,'outcome':'refusal','priceFromMinor':4000000,'priceToMinor':4000000,'search':'Север','limit':1}).json()
    assert response['total']==2 and len(response['items'])==1
    assert response['items'][0]['priceMinor']==4000000
    first=client.get('/api/v1/deals',params={**SCOPE,'limit':2}).json()
    second=client.get('/api/v1/deals',params={**SCOPE,'limit':2,'offset':2}).json()
    assert set(r['id'] for r in first['items']).isdisjoint(r['id'] for r in second['items'])
    assert client.get('/api/v1/deals',params={**SCOPE,'priceFromMinor':10,'priceToMinor':1}).status_code==422
    assert client.get('/api/v1/clients',params={'limit':101}).status_code==422
    assert client.get('/api/v1/comparisons',params=[*SCOPE.items(),('segmentCode','low')]).status_code==422
    assert client.get('/api/v1/comparisons',params=[*SCOPE.items(),('segmentCode','low'),('segmentCode','high')]).status_code==200


def test_clients_and_empty(client):
    response=client.post('/api/v1/clients',json={'displayName':'  Новый клиент  '})
    assert response.status_code==201 and response.json()['client']['displayName']=='Новый клиент'
    assert client.post('/api/v1/clients',json={'displayName':'  '}).status_code==422
    result=client.get('/api/v1/analytics',params={**SCOPE,'productKey':'service-package-b'}).json()
    assert result['summary']['purchaseRate'] is None and result['priceBins']==[]
    assert len(result['segmentSummary'])==4


def test_cached_analysis_does_not_reload_source_deals(client, monkeypatch):
    first=client.get('/api/v1/analytics',params=SCOPE).json()
    def unexpected_snapshot(_):
        raise AssertionError('Cached reads must not scan the deals table')
    with monkeypatch.context() as patch:
        patch.setattr(client.app.state.db,'snapshot',unexpected_snapshot)
        for endpoint in ['analytics','dashboard','segments','comparisons']:
            response=client.get('/api/v1/'+endpoint,params=SCOPE)
            assert response.status_code==200, response.text
    assert client.post('/api/v1/deals',json=body(),headers={'Idempotency-Key':'cache-refresh'}).status_code==201
    second=client.get('/api/v1/analytics',params=SCOPE).json()
    assert second['dataRevision']==first['dataRevision']+1
    assert second['summary']['dealsCount']==first['summary']['dealsCount']+1


@pytest.mark.skipif(not os.getenv('TEST_DATABASE_URL'),reason='Concurrent workers require PostgreSQL')
def test_concurrent_first_start_migrates_and_seeds_once(client):
    url=os.environ['TEST_DATABASE_URL']
    downgrade(client.app.state.db.engine)
    def initialize(_):
        db=Database(url)
        try:
            db.initialize(seed=True)
            return db.snapshot(Scope.model_validate(SCOPE))
        finally:
            db.engine.dispose()
    with ThreadPoolExecutor(max_workers=4) as pool:
        snapshots=list(pool.map(initialize,range(4)))
    assert all(row['revision']==1 and len(row['deals'])==24 for row in snapshots)


def test_migration_and_constraints(tmp_path):
    db=Database(f'sqlite:///{tmp_path / "migration.db"}')
    upgrade(db.engine);upgrade(db.engine)
    assert 'analysis_sources' in inspect(db.engine).get_table_names()
    with pytest.raises(IntegrityError), db.write() as (session,_):
        session.add(Deal(id='72000000-0000-4000-8000-999999999999',client_id=FIXTURE['clients'][0]['id'],product_key='service-package-a',term_months=12,currency='RUB',price_minor=-1,outcome='purchase',occurred_on=date(2026,9,1),created_at=__import__('datetime').datetime.now()))
        session.flush()
    downgrade(db.engine)
    assert inspect(db.engine).get_table_names()==[]


def test_metrics_and_segments():
    result=analyze(FIXTURE['deals'],SCOPE,1)
    assert [r['code'] for r in result['segments']]==['high','medium','low','insufficient_data']
    assert sum(b['dealsCount'] for b in result['priceBins'])==len(FIXTURE['deals'])
    assert sum(s['dealsCount'] for s in result['segmentSummary'])==len(FIXTURE['deals'])
    assert sum(s['clientsCount'] for s in result['segmentSummary'])==4
    assert len({s['clientId'] for s in result['segments']})==4
    one=[dict(d,priceMinor=100) for d in FIXTURE['deals']]
    same=analyze(one,SCOPE,1)
    assert len(same['priceBins'])==1
    assert same['segments'][0]['reason']=='single_price'
    reversed_deals=[dict(d,outcome='purchase' if d['priceMinor']==4000000 else 'refusal') for d in FIXTURE['deals']]
    assert segment_clients(reversed_deals)[0]['reason']=='non_monotonic'
    rows=comparisons(result)
    assert rows[0]['purchaseRate']>=rows[1]['purchaseRate']


@pytest.mark.parametrize('purchases,expected',[(6,'low'),(5,'medium'),(3,'high')])
def test_exact_segment_boundaries(purchases,expected):
    # pLow=.6; pHigh=.6/.5/.3 gives score=0/.1/.3 exactly.
    rows=[dict(FIXTURE['deals'][0],id=str(i),priceMinor=100,outcome='purchase' if i<6 else 'refusal') for i in range(10)]
    rows += [dict(FIXTURE['deals'][0],id=str(i+10),priceMinor=400,outcome='purchase' if i<purchases else 'refusal') for i in range(10)]
    assert segment_clients(rows)[0]['code']==expected
