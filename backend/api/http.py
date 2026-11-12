"""Common error envelopes, request IDs and logging."""
import logging
import time
from uuid import uuid4

from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException

from ..common.errors import DomainError


def configure_http(app):
    logger = logging.getLogger('pricing.requests')

    def error(request,status,code,message,fields=None):
        return JSONResponse(status_code=status,content={'error':dict(code=code,message=message,
            fields=fields or [],requestId=getattr(request.state,'request_id',str(uuid4())))})

    @app.middleware('http')
    async def request_id(request,call_next):
        request.state.request_id=str(uuid4());started=time.perf_counter()
        try:response=await call_next(request)
        except Exception:
            logger.exception('request.failed request_id=%s path=%s',request.state.request_id,request.url.path)
            response=error(request,500,'INTERNAL_ERROR','Не удалось выполнить запрос. Повторите попытку.')
        response.headers['X-Request-Id']=request.state.request_id
        response.headers['Cache-Control']='no-store'
        if request.method!='GET' or response.status_code>=400:
            logger.info('request.completed request_id=%s method=%s path=%s status=%s elapsed_ms=%.3f',
                request.state.request_id,request.method,request.url.path,response.status_code,(time.perf_counter()-started)*1000)
        return response

    @app.exception_handler(RequestValidationError)
    async def validation(request,exc):
        fields=[dict(path='.'.join(map(str,row['loc'][1:])),code=row['type'],message=row['msg']) for row in exc.errors()]
        logger.warning('validation.failed request_id=%s fields=%s',request.state.request_id,[row['path'] for row in fields])
        return error(request,422,'VALIDATION_ERROR','Проверьте заполненные поля',fields)

    @app.exception_handler(DomainError)
    async def domain_error(request,exc):
        return error(request,exc.status,exc.code,exc.message,
            [dict(path=exc.path,code=exc.code,message=exc.message)] if exc.path else [])

    @app.exception_handler(HTTPException)
    async def http_error(request,exc):
        return error(request,exc.status_code,'NOT_FOUND' if exc.status_code==404 else 'HTTP_ERROR',
            'Страница или запись не найдена' if exc.status_code==404 else 'Недопустимый запрос')
