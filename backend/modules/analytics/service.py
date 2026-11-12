"""Coordinate the analysis cache and persisted snapshots."""
import hashlib
import json
from collections import OrderedDict
from threading import RLock

from sqlalchemy import select
from sqlalchemy.exc import OperationalError

from ...common.errors import DomainError
from ...storage.models import AnalysisRun, AnalysisSource, ClientSegment, Revision
from .calculation import METHOD_VERSION, analyze


class AnalysisService:
    def __init__(self, db):
        self.db = db
        self.cache = OrderedDict()
        self.cache_lock = RLock()

    def current(self, scope):
        for attempt in range(5):
            try:
                return self._get_analysis(scope)
            except OperationalError as exc:
                if getattr(exc.orig, 'sqlstate', None) != '40001' or attempt == 4:
                    raise

    def _get_analysis(self,scope):
        db = self.db
        scope_key=hashlib.sha256(json.dumps(scope.public(),sort_keys=True).encode()).hexdigest()
        with db.read() as session:revision=session.get(Revision,1).revision
        key=(scope_key,revision,METHOD_VERSION)
        with self.cache_lock:
            if key in self.cache:
                self.cache.move_to_end(key)
                return self.cache[key]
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
        with self.cache_lock:
            self.cache[key]=result
            while len(self.cache)>8:self.cache.popitem(last=False)
        return result


    def sources(self, analysis_id, query):
        with self.db.read() as session:
            row = session.get(AnalysisRun, str(analysis_id))
            if row is None:
                raise DomainError('Расчёт не найден', 'NOT_FOUND', 404)
            source = row.source_snapshot_json or []
            return dict(items=source[query.offset:query.offset + query.limit], total=len(source),
                        offset=query.offset, limit=query.limit, dataRevision=row.data_revision,
                        analysisId=row.id)
