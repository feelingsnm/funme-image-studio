"""统一错误 envelope · 与前端 ApiErrorEnvelope 对齐

输出形态:
    {
      "error": "validation_error",
      "message": "...",
      "requestId": "req_xxx",
      "detail": {...}
    }

挂在 main.py 的全局 exception handler:
- ApiException        → 显式抛(业务错误,带 status / code)
- ValidationError    → 422,detail = pydantic 错误列表
- HTTPException      → 透传 status,detail 包装
- Exception          → 500,不暴露内部细节,只给 message
"""
from __future__ import annotations

import logging
from typing import Any

from fastapi import HTTPException, Request
from fastapi.responses import JSONResponse
from pydantic import ValidationError

from app.models import ApiErrorEnvelope

logger = logging.getLogger("funme.exceptions")


class ApiException(Exception):
    """业务层显式错误,routers 用这个 raise"""
    def __init__(
        self,
        error: str,
        message: str,
        status_code: int = 400,
        detail: Any = None,
    ):
        self.error = error
        self.message = message
        self.status_code = status_code
        self.detail = detail
        super().__init__(message)


def _envelope_response(
    *,
    status_code: int,
    error: str,
    message: str,
    request_id: str | None,
    detail: Any = None,
) -> JSONResponse:
    env = ApiErrorEnvelope(
        error=error,
        message=message,
        requestId=request_id,
        detail=detail,
    )
    return JSONResponse(
        status_code=status_code,
        content=env.model_dump(by_alias=True, exclude_none=True),
        headers={"X-Request-ID": request_id} if request_id else None,
    )


def _get_rid(request: Request) -> str | None:
    return getattr(request.state, "request_id", None)


async def api_exception_handler(request: Request, exc: ApiException) -> JSONResponse:
    return _envelope_response(
        status_code=exc.status_code,
        error=exc.error,
        message=exc.message,
        request_id=_get_rid(request),
        detail=exc.detail,
    )


async def http_exception_handler(request: Request, exc: HTTPException) -> JSONResponse:
    return _envelope_response(
        status_code=exc.status_code,
        error="http_error",
        message=str(exc.detail) if exc.detail else "HTTP error",
        request_id=_get_rid(request),
    )


async def validation_exception_handler(
    request: Request, exc: ValidationError
) -> JSONResponse:
    return _envelope_response(
        status_code=422,
        error="validation_error",
        message="Request payload failed schema validation",
        request_id=_get_rid(request),
        detail=exc.errors(),
    )


async def unhandled_exception_handler(request: Request, exc: Exception) -> JSONResponse:
    logger.exception("unhandled exception: %s", exc)
    return _envelope_response(
        status_code=500,
        error="internal_error",
        message="Internal server error",
        request_id=_get_rid(request),
    )
