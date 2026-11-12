from concurrent.futures import ThreadPoolExecutor
from copy import deepcopy

from sqlalchemy import select

from backend.storage.models import Deal,DealVersion
from .test_system import client,body,SCOPE


def post(client,key='crud'):
    response=client.post('/api/v1/deals',json=body(),headers={'Idempotency-Key':key})
    assert response.status_code==201,response.text
    return response.json()


def test_edit_delete_recalculate_and_preserve_historical_sources(client):
    created=post(client);deal_id=created['deal']['id']
    before=client.get('/api/v1/analytics',params=SCOPE).json()
    sources=client.get('/api/v1/analyses/'+before['id']+'/sources',params={'limit':100}).json()
    old=next(row for row in sources['items'] if row['id']==deal_id)
    edited=client.put('/api/v1/deals/'+deal_id,json={**body(),'priceMinor':2900000,'outcome':'refusal','expectedVersion':1})
    assert edited.status_code==200,edited.text
    assert edited.json()['deal']['version']==2
    after=client.get('/api/v1/analytics',params=SCOPE).json()
    assert after['summary']['purchasesCount']==before['summary']['purchasesCount']-1
    assert after['summary']['refusalsCount']==before['summary']['refusalsCount']+1
    assert after['dataRevision']==before['dataRevision']+1
    original=client.get('/api/v1/analyses/'+before['id']+'/sources',params={'limit':100}).json()
    assert next(row for row in original['items'] if row['id']==deal_id)==old
    deleted=client.delete('/api/v1/deals/'+deal_id,params={'expectedVersion':2})
    assert deleted.status_code==200,deleted.text
    final=client.get('/api/v1/analytics',params=SCOPE).json()
    assert final['summary']['dealsCount']==before['summary']['dealsCount']-1
    assert deal_id not in final['sourceDealIds']
    with client.app.state.db.read() as session:
        assert session.get(Deal,deal_id).is_deleted
        assert session.get(DealVersion,(deal_id,1)).snapshot_json==old
    history=client.get('/api/v1/deals/'+deal_id+'/history').json()['items']
    assert [row['action'] for row in history]==['created','updated','deleted']
    assert [row['version'] for row in history]==[1,2,3]
    assert client.post('/api/v1/deals',json=body(),headers={'Idempotency-Key':'crud'}).json()==created


def test_stale_edit_and_delete_do_not_overwrite_current_data(client):
    created=post(client);path='/api/v1/deals/'+created['deal']['id']
    assert client.put(path,json={**body(),'priceMinor':2800000,'expectedVersion':1}).status_code==200
    revision=client.get('/api/v1/health').json()['dataRevision']
    for response in [client.put(path,json={**body(),'priceMinor':999999,'expectedVersion':1}),client.delete(path,params={'expectedVersion':1})]:
        assert response.status_code==409 and response.json()['error']['code']=='VERSION_CONFLICT'
    assert client.get('/api/v1/health').json()['dataRevision']==revision
    assert len(client.get(path+'/history').json()['items'])==2


def test_invalid_edit_rolls_back_entire_transaction(client):
    created=post(client);path='/api/v1/deals/'+created['deal']['id']
    revision=client.get('/api/v1/health').json()['dataRevision']
    for changes in [{'priceMinor':0},{'clientId':'71000000-0000-4000-8000-999999999999'},{'outcome':'bad'}]:
        assert client.put(path,json={**body(),**changes,'expectedVersion':1}).status_code==422
    assert client.get('/api/v1/health').json()['dataRevision']==revision
    assert len(client.get(path+'/history').json()['items'])==1


def test_case_insensitive_duplicate_clients_are_reported(client):
    response=client.post('/api/v1/clients',json={'displayName':'  КЛИЕНТ СЕВЕР '})
    assert response.status_code==409 and response.json()['error']['code']=='DUPLICATE_CLIENT'
    assert client.get('/api/v1/clients',params={'search':'север'}).json()['total']==1
    assert client.post('/api/v1/deals',json={k:v for k,v in body().items() if k!='priceMinor'},headers={'Idempotency-Key':'missing'}).status_code==422
    assert client.get('/api/v1/health').json()['status']=='ok'


def test_price_sort_pagination_and_mixed_filters(client):
    values=client.get('/api/v1/deals',params={**SCOPE,'sortBy':'priceMinor','direction':'asc','limit':100}).json()['items']
    assert [row['priceMinor'] for row in values]==sorted(row['priceMinor'] for row in values)
    filtered=client.get('/api/v1/deals',params={**SCOPE,'search':'север','outcome':'refusal','segmentCode':'high','priceFromMinor':4000000,'priceToMinor':4000000}).json()
    assert filtered['total']==2
    assert client.get('/api/v1/deals',params={**SCOPE,'sortBy':'unknown'}).status_code==422


def test_conflicting_concurrent_edits_have_one_winner(client):
    created=post(client);path='/api/v1/deals/'+created['deal']['id']
    def edit(price):return client.put(path,json={**body(),'priceMinor':price,'expectedVersion':1})
    with ThreadPoolExecutor(max_workers=2) as pool:responses=list(pool.map(edit,[1000000,2000000]))
    assert sorted(row.status_code for row in responses)==[200,409]


def test_group_probabilities_counts_and_audit_are_reproducible(client):
    created=post(client)
    result=client.get('/api/v1/analytics',params=SCOPE).json()
    assert result['methodVersion']=='empirical-v2'
    assert len(result['groupAnalyses'])==4
    for group in result['groupAnalyses']:
        assert sum(row['dealsCount'] for row in group['priceBins'])==group['summary']['dealsCount']
    for row in result['segments']:
        assert 0<=row['purchaseProbability']<=1
        assert sum(b['dealsCount'] for b in row['priceProbabilities'])==row['dealsCount']
    events=client.get('/api/v1/activity').json()['items']
    assert any(row['action']=='deal.created' and row['entityId']==created['deal']['id'] for row in events)
    missing=client.get('/api/v1/missing')
    assert missing.status_code==404 and missing.json()['error']['requestId']==missing.headers['X-Request-Id']


def test_server_error_is_logged_without_breaking_next_request(client,monkeypatch,caplog):
    original=client.app.state.db.read
    def unavailable():raise RuntimeError('test database unavailable')
    monkeypatch.setattr(client.app.state.db,'read',unavailable)
    response=client.get('/api/v1/health')
    assert response.status_code==500
    assert response.json()['error']['code']=='INTERNAL_ERROR'
    assert 'test database unavailable' not in response.text
    assert response.headers['X-Request-Id'] in caplog.text
    monkeypatch.setattr(client.app.state.db,'read',original)
    assert client.get('/api/v1/health').status_code==200
