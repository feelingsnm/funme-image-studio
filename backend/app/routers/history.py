"""GET /api/history · 真接 SQLite(T2.5 替换 mock)
POST /api/history/{id}/favorite · 收藏 toggle
"""
from __future__ import annotations

import logging

from fastapi import APIRouter, Body, Path, Query
from fastapi.responses import JSONResponse
from sqlalchemy import func, select

from app.db import session_scope
from app.db_models import GenerationRecord
from app.exceptions import ApiException
from app.models import (
    GetHistoryResponse,
    HistoryItem,
    ToggleFavoriteRequest,
    dump_camel,
)

logger = logging.getLogger("funme.history")

router = APIRouter(prefix="/api/history", tags=["history"])


def _to_history_item(row: GenerationRecord) -> HistoryItem:
    """ORM 行 → API HistoryItem(camelCase by alias)"""
    return HistoryItem.model_validate({
        "id": row.id,
        "createdAt": row.created_at.isoformat() if row.created_at else "",
        "selection": row.selection_json,
        "compiled": row.compiled_json,
        "images": row.images_json,
        "costUsd": row.cost_usd,
        "isFavorited": row.is_favorited,
    })


@router.get("")
async def get_history(
    page: int = Query(default=1, ge=1),
    pageSize: int = Query(default=20, ge=1, le=100),
    favoritedOnly: bool = Query(default=False),
) -> JSONResponse:
    with session_scope() as s:
        stmt = select(GenerationRecord).order_by(GenerationRecord.created_at.desc())
        if favoritedOnly:
            stmt = stmt.where(GenerationRecord.is_favorited.is_(True))

        # 总数
        total_stmt = select(func.count()).select_from(GenerationRecord)
        if favoritedOnly:
            total_stmt = total_stmt.where(GenerationRecord.is_favorited.is_(True))
        total = s.scalar(total_stmt) or 0

        offset = (page - 1) * pageSize
        rows = s.scalars(stmt.offset(offset).limit(pageSize)).all()
        items = [_to_history_item(r) for r in rows]

    resp = GetHistoryResponse(items=items, total=int(total))
    return JSONResponse(content=dump_camel(resp))


@router.post("/{record_id}/favorite")
async def toggle_favorite(
    record_id: str = Path(..., min_length=1),
    body: ToggleFavoriteRequest = Body(...),
) -> JSONResponse:
    if body.id != record_id:
        raise ApiException(
            error="id_mismatch",
            message=f"path id {record_id!r} != body id {body.id!r}",
            status_code=400,
        )
    with session_scope() as s:
        row = s.get(GenerationRecord, record_id)
        if row is None:
            raise ApiException(
                error="not_found",
                message=f"history item {record_id} not found",
                status_code=404,
            )
        row.is_favorited = body.favorited
        s.flush()
        item = _to_history_item(row)
    return JSONResponse(content=dump_camel(item))
