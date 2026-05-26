"""FastAPI 入口 · Funme Image Studio v2 · 后端

挂载顺序:
    CORS → RequestID → AccessLog → /output static → routers
    + 4 个 exception handler(ApiException / HTTPException / ValidationError / Exception)

Routers 状态:
    reference  · GPT-4V 5 类识别 → ReferenceLock
    generate   · 真出图(litellm + gpt-image-2)+ SQLite + audit log
    history    · SQLite + favorite toggle
    poster     · 海报板块(D13)· 产品图+文案 → image_edit 一步出成品海报
"""
from __future__ import annotations

import logging

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from pydantic import ValidationError

from app.config import settings
from app.db import Base, engine
from app.db_models import GenerationRecord  # noqa: F401 · register ORM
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
from app.routers import poster as poster_router
from app.routers import reference as reference_router


def _setup_logging() -> None:
    logging.basicConfig(
        level=settings.log_level.upper(),
        format="%(asctime)s %(levelname)s %(name)s | %(message)s",
        datefmt="%H:%M:%S",
    )


def _ensure_schema() -> None:
    """幂等迁移:给已存在的 generation_record 表补 type 列(SQLite 不随 ORM 自动 ALTER)。

    新库 create_all 已带 type 列(ORM 定义),直接跳过;旧库缺列则 ALTER 补上。
    """
    from sqlalchemy import inspect, text

    insp = inspect(engine)
    if not insp.has_table("generation_record"):
        return
    cols = {c["name"] for c in insp.get_columns("generation_record")}
    if "type" not in cols:
        with engine.begin() as conn:
            conn.execute(
                text("ALTER TABLE generation_record ADD COLUMN type VARCHAR(16) NOT NULL DEFAULT 'generate'")
            )
        logging.getLogger("funme.main").info("migrated: generation_record.type column added")


_setup_logging()

# DB 表幂等建表 + 列迁移(SQLite 本地开发友好)
Base.metadata.create_all(engine)
_ensure_schema()


app = FastAPI(
    title="Funme Image Studio v2 · Backend",
    version="0.1.0",
    description="参考图驱动的导演式 AI 图像工作台 · v1a + 海报板块",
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


# === 静态文件 · 上传图 / 生成图通过 /output/... 直接访问 ===
app.mount("/output", StaticFiles(directory=str(settings.output_path)), name="output")

# === Routers ===
app.include_router(reference_router.router)
app.include_router(generate_router.router)
app.include_router(history_router.router)
app.include_router(poster_router.router)
