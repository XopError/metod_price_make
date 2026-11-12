"""Record and read activity in the shared transaction store."""
import logging
from datetime import datetime, timezone
from uuid import uuid4

from sqlalchemy import func, select

from ...storage.models import AuditEvent, Revision


def audit(session,action,entity_id,revision):
    session.add(AuditEvent(id=str(uuid4()),action=action,entity_id=entity_id,
        data_revision=revision,created_at=datetime.now(timezone.utc)))
    logging.getLogger('pricing.actions').info('%s entity=%s revision=%s',action,entity_id,revision)


def list_activity(db, query):
    with db.read() as session:
        total=session.scalar(select(func.count()).select_from(AuditEvent))
        rows=session.scalars(select(AuditEvent).order_by(AuditEvent.created_at.desc(),AuditEvent.id).offset(query.offset).limit(query.limit))
        return dict(items=[dict(id=row.id,action=row.action,entityId=row.entity_id,dataRevision=row.data_revision,createdAt=row.created_at.isoformat()) for row in rows],
            total=total,offset=query.offset,limit=query.limit,dataRevision=session.get(Revision,1).revision)
