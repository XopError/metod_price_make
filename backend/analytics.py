"""Participant 3: reproducible analysis, probability estimates and comparisons."""
import hashlib
import json
from datetime import datetime,timezone
from uuid import uuid4

from sqlalchemy import select

from .database import AnalysisRun,AnalysisSource,ClientSegment,Revision
from .metrics import metrics
from .segmentation import PARAMETERS,SEGMENT_CODES,bin_index,segment_clients

METHOD_VERSION='empirical-v2'


def price_ranges(deals,bounds=None):
    if not deals and bounds is None:return []
    low,high=bounds or (min(d['priceMinor'] for d in deals),max(d['priceMinor'] for d in deals))
    return [dict(index=index,fromMinor=low+(high-low)*index/3,toMinor=low+(high-low)*(index+1)/3,
        upperInclusive=low==high or index==2,
        **metrics([d for d in deals if bin_index(d['priceMinor'],low,high)==index]))
        for index in range(1 if low==high else 3)]


def increase_from(bins,by_count=False):
    for previous,current in zip(bins,bins[1:]):
        if min(previous['dealsCount'],current['dealsCount'])<2:continue
        increased=current['refusalsCount']>previous['refusalsCount'] if by_count else current['refusalsCount']*previous['dealsCount']>previous['refusalsCount']*current['dealsCount']
        if increased:return current['fromMinor']
    return None


def analyze(deals,scope,revision,analysis_id=None,computed_at=None):
    bins=price_ranges(deals);warnings=[]
    if not deals:warnings.append('NO_DATA')
    elif len(bins)==1:warnings.append('SINGLE_PRICE')
    increase=increase_from(bins)
    if deals and increase is None:warnings.append('NO_SUPPORTED_REFUSAL_INCREASE')
    by_client={}
    for deal in deals:by_client.setdefault(deal['clientId'],[]).append(deal)
    bounds=(min(d['priceMinor'] for d in deals),max(d['priceMinor'] for d in deals)) if deals else None
    assignments=segment_clients(deals,bins)
    for row in assignments:
        source=by_client[row['clientId']]
        row['purchaseProbability']=metrics(source)['purchaseRate']
        row['priceProbabilities']=price_ranges(source,bounds)
    groups=[];summaries=[]
    for code in SEGMENT_CODES:
        client_ids={row['clientId'] for row in assignments if row['code']==code}
        source=[deal for client_id in client_ids for deal in by_client[client_id]]
        summary=dict(code=code,**metrics(source));summaries.append(summary)
        group_bins=price_ranges(source)
        groups.append(dict(code=code,priceBins=group_bins,summary=summary,
            refusalIncreaseFromMinor=increase_from(group_bins),refusalCountIncreaseFromMinor=increase_from(group_bins,True)))
    return dict(id=analysis_id or str(uuid4()),scope=scope,dataRevision=revision,methodVersion=METHOD_VERSION,
        computedAt=computed_at or datetime.now(timezone.utc).isoformat().replace('+00:00','Z'),
        sourceDealIds=sorted(d['id'] for d in deals),parameters=PARAMETERS.copy(),summary=metrics(deals),
        priceBins=bins,segments=assignments,segmentSummary=summaries,groupAnalyses=groups,
        refusalIncreaseFromMinor=increase,refusalCountIncreaseFromMinor=increase_from(bins,True),warnings=warnings)


def comparisons(analysis,codes=None,sort_by='purchaseRate',direction='desc'):
    codes=codes or SEGMENT_CODES
    rows=[dict(row) for row in analysis['segmentSummary'] if row['code'] in codes]
    rows.sort(key=lambda row:(row[sort_by] is None,(row[sort_by] or 0)*(-1 if direction=='desc' else 1),SEGMENT_CODES.index(row['code'])))
    rank,previous=0,object()
    for row in rows:
        value=row[sort_by]
        if value is not None and value!=previous:rank+=1
        row['rank']=rank if value is not None else None;previous=value
    return rows


def get_analysis(db,scope):
    scope_key=hashlib.sha256(json.dumps(scope.public(),sort_keys=True).encode()).hexdigest()
    with db.read() as session:revision=session.get(Revision,1).revision
    key=(scope_key,revision,METHOD_VERSION)
    with db.cache_lock:
        if key in db.analysis_cache:
            db.analysis_cache.move_to_end(key)
            return db.analysis_cache[key]
    with db.read() as session:
        existing=session.scalar(select(AnalysisRun).where(AnalysisRun.scope_key==scope_key,AnalysisRun.data_revision==revision,AnalysisRun.method_version==METHOD_VERSION))
        result=existing.result_json if existing else None
    if result is None:
        snapshot=db.snapshot(scope)
        with db.write() as (session,_revision):
            existing=session.scalar(select(AnalysisRun).where(AnalysisRun.scope_key==scope_key,AnalysisRun.data_revision==snapshot['revision'],AnalysisRun.method_version==METHOD_VERSION))
            if existing:result=existing.result_json
            else:
                result=analyze(snapshot['deals'],scope.public(),snapshot['revision'])
                session.add(AnalysisRun(id=result['id'],scope_key=scope_key,data_revision=snapshot['revision'],method_version=METHOD_VERSION,result_json=result,source_snapshot_json=snapshot['deals']))
                session.flush()
                session.add_all(AnalysisSource(analysis_id=result['id'],deal_id=deal_id) for deal_id in result['sourceDealIds'])
                session.add_all(ClientSegment(analysis_id=result['id'],client_id=row['clientId'],segment_code=row['code'],result_json=row) for row in result['segments'])
    key=(scope_key,result['dataRevision'],METHOD_VERSION)
    with db.cache_lock:
        db.analysis_cache[key]=result
        while len(db.analysis_cache)>8:db.analysis_cache.popitem(last=False)
    return result

