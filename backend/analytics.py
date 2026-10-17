"""yrikk455-hash / #7: calculations and persisted snapshots."""
import hashlib
import json
from datetime import datetime, timezone
from decimal import Decimal, ROUND_HALF_UP
from uuid import uuid4

from sqlalchemy import select

from .database import AnalysisRun, AnalysisSource, ClientSegment
from .segmentation import PARAMETERS, SEGMENT_CODES, bin_index, segment_clients


def metrics(deals):
    count = len(deals)
    purchases = sum(d['outcome'] == 'purchase' for d in deals)
    return dict(clientsCount=len({d['clientId'] for d in deals}), dealsCount=count,
                purchasesCount=purchases, refusalsCount=count-purchases,
                purchaseRate=float((Decimal(purchases)/count).quantize(Decimal('0.000001'), rounding=ROUND_HALF_UP)) if count else None,
                refusalRate=float((Decimal(count-purchases)/count).quantize(Decimal('0.000001'), rounding=ROUND_HALF_UP)) if count else None,
                averagePriceMinor=int((Decimal(sum(d['priceMinor'] for d in deals))/count).quantize(Decimal('1'), rounding=ROUND_HALF_UP)) if count else None)


def analyze(deals, scope, revision, analysis_id=None, computed_at=None):
    bins, warnings, increase = [], [], None
    if deals:
        low, high = min(d['priceMinor'] for d in deals), max(d['priceMinor'] for d in deals)
        if low == high:
            warnings.append('SINGLE_PRICE')
        for index in range(1 if low == high else 3):
            rows = [d for d in deals if bin_index(d['priceMinor'], low, high) == index]
            bins.append(dict(index=index, fromMinor=low+(high-low)*index/3,
                             toMinor=low+(high-low)*(index+1)/3,
                             upperInclusive=low == high or index == 2, **metrics(rows)))
        for previous, current in zip(bins, bins[1:]):
            # Compare exact counts; displayed rounded rates never decide a boundary.
            if min(previous['dealsCount'], current['dealsCount']) >= 2 and current['refusalsCount']*previous['dealsCount'] > previous['refusalsCount']*current['dealsCount']:
                increase = current['fromMinor']
                break
        if increase is None:
            warnings.append('NO_SUPPORTED_REFUSAL_INCREASE')
    else:
        warnings.append('NO_DATA')
    assignments = segment_clients(deals, bins)
    by_client = {row['clientId']: row['code'] for row in assignments}
    summary = [dict(code=code, **metrics([d for d in deals if by_client[d['clientId']] == code])) for code in SEGMENT_CODES]
    return dict(id=analysis_id or str(uuid4()), scope=scope, dataRevision=revision, methodVersion='demo-v1',
                computedAt=computed_at or datetime.now(timezone.utc).isoformat().replace('+00:00', 'Z'),
                sourceDealIds=sorted(d['id'] for d in deals), parameters=PARAMETERS.copy(),
                summary=metrics(deals), priceBins=bins, segments=assignments, segmentSummary=summary,
                refusalIncreaseFromMinor=increase, warnings=warnings)


def comparisons(analysis, codes=None, sort_by='purchaseRate', direction='desc'):
    codes = codes or SEGMENT_CODES
    rows = [dict(row) for row in analysis['segmentSummary'] if row['code'] in codes]
    rows.sort(key=lambda row: (row[sort_by] is None,
        (row[sort_by] or 0) * (-1 if direction == 'desc' else 1), SEGMENT_CODES.index(row['code'])))
    rank, previous = 0, object()
    for row in rows:
        value = row[sort_by]
        if value is not None and value != previous:
            rank += 1
        row['rank'] = rank if value is not None else None
        previous = value
    return rows


def get_analysis(db, scope):
    scope_key = hashlib.sha256(json.dumps(scope.public(), sort_keys=True).encode()).hexdigest()
    # A cached read must not load all deals or acquire the dataset write lock.
    # Read the revision and the result in the same repeatable-read transaction.
    from .database import Revision
    with db.read() as session:
        revision = session.get(Revision, 1).revision
        existing = session.scalar(select(AnalysisRun).where(AnalysisRun.scope_key == scope_key,
            AnalysisRun.data_revision == revision, AnalysisRun.method_version == 'demo-v1'))
        if existing:
            return existing.result_json
    snapshot = db.snapshot(scope)
    with db.write() as (session, _revision):
        existing = session.scalar(select(AnalysisRun).where(AnalysisRun.scope_key == scope_key,
            AnalysisRun.data_revision == snapshot['revision'], AnalysisRun.method_version == 'demo-v1'))
        if existing:
            return existing.result_json
        result = analyze(snapshot['deals'], scope.public(), snapshot['revision'])
        session.add(AnalysisRun(id=result['id'], scope_key=scope_key, data_revision=snapshot['revision'],
                                method_version='demo-v1', result_json=result))
        session.flush()
        session.add_all(AnalysisSource(analysis_id=result['id'], deal_id=deal_id) for deal_id in result['sourceDealIds'])
        session.add_all(ClientSegment(analysis_id=result['id'], client_id=row['clientId'], segment_code=row['code'], result_json=row) for row in result['segments'])
        return result
