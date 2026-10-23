"""Mixed 100 rps test on the isolated benchmark stand; removes only its own records."""
import asyncio,json,math,time
from datetime import date,datetime,timezone
from pathlib import Path
from uuid import uuid4
import httpx
from .load_test import SCOPE

async def run():
    base='http://127.0.0.1:8001';created=[];errors=[];times={'read':[],'write':[]};count=1000
    async with httpx.AsyncClient(base_url=base,trust_env=False,timeout=30,limits=httpx.Limits(max_connections=200)) as client:
        before=(await client.get('/api/v1/analytics',params=SCOPE)).json()
        if before['summary']['dealsCount']!=10000:raise RuntimeError('Expected the isolated 10000-deal benchmark stand')
        cid=(await client.get('/api/v1/clients')).json()['items'][0]['id'];runid=str(uuid4())
        body={**SCOPE,'clientId':cid,'priceMinor':1550030,'outcome':'purchase','occurredOn':date.today().isoformat(),'comment':'Mixed benchmark '+runid}
        async def request(i):
            write=i%10==0;start=time.perf_counter()
            try:
                response=await client.post('/api/v1/deals',json=body,headers={'Idempotency-Key':runid+'-'+str(i)}) if write else await client.get('/api/v1/deals',params=SCOPE)
                if response.status_code!=(201 if write else 200):errors.append(response.status_code)
                elif write:created.append(response.json()['deal'])
            except httpx.HTTPError as exc:errors.append(type(exc).__name__)
            times['write' if write else 'read'].append((time.perf_counter()-start)*1000)
        started=time.perf_counter();tasks=[]
        for i in range(count):
            await asyncio.sleep(max(0,started+i/100-time.perf_counter()));tasks.append(asyncio.create_task(request(i)))
        await asyncio.gather(*tasks);elapsed=time.perf_counter()-started
        after=(await client.get('/api/v1/analytics',params=SCOPE)).json()
        coherent=after['summary']['dealsCount']==before['summary']['dealsCount']+len(created) and after['dataRevision']==before['dataRevision']+len(created)
        cleanup_errors=[]
        for deal in created:
            response=await client.delete('/api/v1/deals/'+deal['id'],params={'expectedVersion':1})
            if response.status_code!=200:cleanup_errors.append(response.status_code)
        final=(await client.get('/api/v1/analytics',params=SCOPE)).json()
    def stats(values):
        values=sorted(values)
        return {key:round(values[max(0,math.ceil(len(values)*p)-1)],3) for key,p in [('p50',.5),('p95',.95),('p99',.99),('max',1)]}
    report=dict(testedAt=datetime.now(timezone.utc).isoformat(),baseUrl=base,sourceDeals=10000,requests=count,requestedRps=100,
        achievedRps=round(count/elapsed,2),mix='90% paginated reads, 10% creates; then own-record deletion',errors=errors,
        created=len(created),latencyMs={key:stats(values) for key,values in times.items()},consistentRevisionAndTotals=coherent,
        cleanupErrors=cleanup_errors,finalDeals=final['summary']['dealsCount'],latencySlaMs=None)
    report['passed']=not errors and not cleanup_errors and coherent and final['summary']['dealsCount']==10000 and count/elapsed>=98
    Path('documents/load-test-mixed.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8');print(json.dumps(report,ensure_ascii=False))
    return 0 if report['passed'] else 1
if __name__=='__main__':raise SystemExit(asyncio.run(run()))
