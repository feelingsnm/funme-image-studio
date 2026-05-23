"""FastAPI 入口 · Funme Image Studio v2 · 后端

挂载顺序:
    CORS → RequestID → AccessLog → app routes
    + 4 个 exception handler(ApiException / HTTPException / ValidationError / Exception)

T1.4 后挂 3 个 mock router(reference / generate / history)。
"""
from __future__ import annotations

import logging

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from pydantic import ValidationError

from app.config import settings
from app.exceptions import (
    ApiException,
    api_exception_handler,
    http_exception_handler,
    unhandled_exception_handler,
    validation_exception_handler,
)
from app.middleware import AccessLogMiddleware, RequestIDMiddleware
from app.routers import generate as generate_router
from app.routers import history as history_router
from app.routers import reference as reference_router


def _setup_logging() -> None:
    logging.basicConfig(
        level=settings.log_level.upper(),
        format="%(asctime)s %(levelname)s %(name)s | %(message)s",
        datefmt="%H:%M:%S",
    )


_setup_logging()


app = FastAPI(
    title="Funme Image Studio v2 · Backend",
    version="0.1.0",
    description="参考图驱动的导演式 AI 图像工作台 · v1a Phase 1 后端骨架",
)

# === 中间件(注意:Starlette 中间件后挂的先执行) ===
app.add_middleware(AccessLogMiddleware)
app.add_middleware(RequestIDMiddleware)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["X-Request-ID"],
)

# === 异常处理 ===
app.add_exception_handler(ApiException, api_exception_handler)
app.add_exception_handler(HTTPException, http_exception_handler)
app.add_exception_handler(ValidationError, validation_exception_handler)
app.add_exception_handler(Exception, unhandled_exception_handler)


@app.get("/health")
async def health() -> dict[str, str]:
    return {
        "status": "ok",
        "service": "funme-image-studio-v2",
        "image_model": settings.image_model,
    }


# === T1.3 自检端点 · 故意 raise,验证 envelope 格式 ===
@app.get("/__debug/boom")
async def boom():
    raise RuntimeError("intentional crash for envelope test")


# === 静态文件 · 上传图 / 生成图通过 /output/... 直接访问 ===
app.mount("/output", StaticFiles(directory=str(settings.output_path)), name="output")

# === Routers ===
app.include_router(reference_router.router)
app.include_router(generate_router.router)
app.include_router(history_router.router)
