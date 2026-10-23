"""Fixed arrival-rate HTTP test. Example: python -m backend.load_test --seconds 10 --rps 100.

GET only; no source data are changed. Run against a disposable test stand.
Reports end-to-end client latency, including queueing and response body transfer.
"""
import argparse
import asyncio
import json
import math
import platform
import ssl
import time
from datetime import datetime, timezone
from pathlib import Path

import httpx

SCOPE = dict(productKey='service-package-a', termMonths=12, currency='RUB')


async def measure(base, endpoint, seconds, rps, ca=None):
    latencies, errors, scheduling = [], [], []
    count = int(seconds*rps)
    async with httpx.AsyncClient(base_url=base, timeout=30, trust_env=False,
        verify=ssl.create_default_context(cafile=ca),
        limits=httpx.Limits(max_connections=200,max_keepalive_connections=200)) as client:
        warm=await client.get('/api/v1/'+endpoint, params=SCOPE)
        warm.raise_for_status()
        analysis=warm.json()
        metadata=analysis.get('analysis',analysis)
        if 'summary' not in metadata:
            source=await client.get('/api/v1/analytics',params=SCOPE)
            source.raise_for_status()
            metadata=source.json()
        started=time.perf_counter()
        async def request(scheduled):
            sent=time.perf_counter()
            scheduling.append((sent-scheduled)*1000)
            try:
                response=await client.get('/api/v1/'+endpoint,params=SCOPE)
                if response.status_code!=200:
                    errors.append(str(response.status_code))
            except httpx.HTTPError as exc:
                errors.append(type(exc).__name__)
            latencies.append((time.perf_counter()-sent)*1000)
        pending=[]
        for index in range(count):
            scheduled=started+index/rps
            await asyncio.sleep(max(0,scheduled-time.perf_counter()))
            pending.append(asyncio.create_task(request(scheduled)))
        await asyncio.gather(*pending)
        elapsed=time.perf_counter()-started
    ordered=sorted(latencies)
    def percentile(p):return round(ordered[max(0,math.ceil(len(ordered)*p)-1)],3)
    achieved=count/elapsed
    return dict(endpoint=endpoint,requestedRps=rps,requests=count,elapsedSeconds=round(elapsed,3),
        achievedRps=round(achieved,2),errors=len(errors),errorExamples=errors[:5],
        latencyMs=dict(p50=percentile(.5),p95=percentile(.95),p99=percentile(.99),max=round(max(latencies),3)),
        maxSchedulingLagMs=round(max(scheduling),3),sourceDeals=metadata['summary']['dealsCount'],dataRevision=metadata['dataRevision'],
        capacityPassed=not errors and achieved>=rps*.98)


async def run(args):
    results=[]
    for endpoint in args.endpoints.split(','):
        row=await measure(args.base.rstrip('/'),endpoint,args.seconds,args.rps,args.ca)
        results.append(row)
        print(json.dumps(row,ensure_ascii=False),flush=True)
    report=dict(testedAt=datetime.now(timezone.utc).isoformat(),client=platform.platform(),
        baseUrl=args.base,latencySlaMs=None,notes='Warm reads; one endpoint at a time. Capacity allows 2% timer/drain tolerance. No write or cold-cache SLA is implied.',results=results)
    if args.output:Path(args.output).write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8')
    return 0 if all(r['capacityPassed'] for r in results) else 1


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--base',default='http://127.0.0.1:8080')
    parser.add_argument('--rps',type=int,default=100)
    parser.add_argument('--seconds',type=float,default=10)
    parser.add_argument('--endpoints',default='dashboard,analytics,deals')
    parser.add_argument('--output')
    parser.add_argument('--ca',help='Optional local CA file; certificate verification stays enabled')
    args=parser.parse_args()
    if not 1<=args.rps<=1000 or args.seconds<1:parser.error('rps: 1..1000; seconds: >=1')
    raise SystemExit(asyncio.run(run(args)))
