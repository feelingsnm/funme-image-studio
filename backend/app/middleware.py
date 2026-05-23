"""中间件 · RequestID + 访问日志

挂载顺序(main.py):CORS → RequestID → AccessLog → app routes
- RequestID 必须最早,后续日志 / 异常 envelope 都引用 request.state.request_id
- AccessLog 在 RequestID 之后,这样能拿到 request_id
"""
from __future__ import annotations

import logging
import time
import uuid

from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
from starlette.responses import Response

logger = logging.getLogger("funme.access")


class RequestIDMiddleware(BaseHTTPMiddleware):
    """为每个请求生成 X-Request-ID(若客户端没传) · 同时放到 request.state"""

    HEADER = "X-Request-ID"

    async def dispatch(self, request: Request, call_next):
        rid = request.headers.get(self.HEADER) or f"req_{uuid.uuid4().hex[:12]}"
        request.state.request_id = rid

        response: Response = await call_next(request)
        response.headers[self.HEADER] = rid
        return response


class AccessLogMiddleware(BaseHTTPMiddleware):
    """单行结构化访问日志:method path status elapsed_ms request_id"""

    async def dispatch(self, request: Request, call_next):
        start = time.perf_counter()
        response: Response = await call_next(request)
        elapsed_ms = (time.perf_counter() - start) * 1000

        rid = getattr(request.state, "request_id", "-")
        logger.info(
            "%s %s -> %d %.1fms rid=%s",
            request.method,
            request.url.path,
            response.status_code,
            elapsed_ms,
            rid,
        )
        return response
