"""GET /api/history · mock 版本

T1.4 阶段:返回空数组(前端 v1a 期间 history/save/favorite 仍走 localStorage,
只有 analyze / generate 切真 fetch — 见 tasks.md T1.5)。

T2.5 替换为 SQLite + ORM 真接历史。
"""
from __future__ import annotations

from fastapi import APIRouter, Query
from fastapi.responses import JSONResponse

from app.models import GetHistoryResponse, dump_camel

router = APIRouter(prefix="/api/history", tags=["history"])


@router.get("")
async def get_history(
    page: int = Query(default=1, ge=1),
    pageSize: int = Query(default=20, ge=1, le=100),
    favoritedOnly: bool = Query(default=False),
) -> JSONResponse:
    # mock:T1.4 暂返回空,真实数据在前端 localStorage
    resp = GetHistoryResponse(items=[], total=0)
    return JSONResponse(content=dump_camel(resp))
