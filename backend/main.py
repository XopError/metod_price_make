"""FastAPI composition root for the pricing modular monolith."""
import logging
import os
from contextlib import asynccontextmanager

from fastapi import FastAPI

from .api.http import configure_http
from .modules.analytics.routes import build_router as analytics_router
from .modules.analytics.service import AnalysisService
from .modules.audit.routes import build_router as audit_router
from .modules.sales.routes import build_router as sales_router
from .modules.sales.service import ensure_product
from .storage.database import Database
from .storage.migrate import DEFAULT_URL
from .storage.models import Revision


def create_app(database_url=None, seed=False):
    db = Database(database_url or os.getenv('DATABASE_URL', DEFAULT_URL))
    analysis = AnalysisService(db)
    logging.basicConfig(level=logging.INFO, format='%(asctime)s %(levelname)s %(name)s %(message)s')

    @asynccontextmanager
    async def lifespan(app):
        db.initialize(seed=seed or os.getenv('SEED_DEMO') == 'true')
        try:
            yield
        finally:
            db.engine.dispose()

    app = FastAPI(title='Методика ценообразования', version='2.0.0', lifespan=lifespan)
    app.state.db = db
    configure_http(app)

    def current_analysis(scope):
        ensure_product(db, scope)
        return analysis.current(scope)

    @app.get('/api/v1/health')
    def health():
        with db.read() as session:
            return dict(status='ok', dataRevision=session.get(Revision, 1).revision)

    app.include_router(sales_router(db, current_analysis))
    app.include_router(analytics_router(analysis, current_analysis))
    app.include_router(audit_router(db))
    return app


app = create_app()
