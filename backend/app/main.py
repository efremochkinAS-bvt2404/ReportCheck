from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from .api import router
from .services.document_reader import LIMIT

app = FastAPI(title="ReportCheck")
app.include_router(router)


@app.middleware("http")
async def limit(request: Request, call_next):
    if request.method in ("POST", "PUT"):
        size = 0
        buffers = []
        async for chunk in request.stream():
            size += len(chunk)
            if size > LIMIT + 65536:
                return JSONResponse({"detail": "Слишком большой запрос"}, 413)
            buffers.append(chunk)
        request._body = b"".join(buffers)
    return await call_next(request)


@app.exception_handler(RequestValidationError)
async def validation(request, error):
    return JSONResponse(
        {"detail": [dict(loc=e["loc"], msg=e["msg"]) for e in error.errors()]}, 422
    )
