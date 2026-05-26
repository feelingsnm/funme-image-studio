"""GET /api/history · 真接 SQLite(T2.5 替换 mock)
POST /api/history/{id}/favorite · 收藏 toggle

历史同时收纳 generate 与 poster 两类记录(D13):
  - 响应每项带 `type`(generate / poster)
  - selection / compiled 直接回传原始 JSON 快照(两类结构不同,不强转 ModuleSelection,
    否则 poster 记录会因缺 9 模块字段而校验崩)
"""
from __future__ import annotations

import logging
from typing import Any

from fastapi import APIRouter, Body, Path, Query
from fastapi.responses import JSONResponse
from sqlalchemy import func, select

from app.config import settings
from app.db import session_scope
from app.db_models import GenerationRecord
from app.exceptions import ApiException
from app.models import ToggleFavoriteRequest

logger = logging.getLogger("funme.history")

router = APIRouter(prefix="/api/history", tags=["history"])


def _to_history_dict(row: GenerationRecord) -> dict[str, Any]:
    """ORM 行 → camelCase dict(generate / poster 通用,selection 原样回传)"""
    return {
        "id": row.id,
        "createdAt": row.created_at.isoformat() if row.created_at else "",
        "type": row.record_type,
        "selection": row.selection_json,
        "compiled": row.compiled_json,
        "images": row.images_json,
        "costUsd": row.cost_usd,
        "isFavorited": row.is_favorited,
    }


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

        total_stmt = select(func.count()).select_from(GenerationRecord)
        if favoritedOnly:
            total_stmt = total_stmt.where(GenerationRecord.is_favorited.is_(True))
        total = s.scalar(total_stmt) or 0

        offset = (page - 1) * pageSize
        rows = s.scalars(stmt.offset(offset).limit(pageSize)).all()
        items = [_to_history_dict(r) for r in rows]

    return JSONResponse(content={"items": items, "total": int(total)})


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
        item = _to_history_dict(row)
    return JSONResponse(content=item)


def _delete_output_file(url: str | None) -> bool:
    """把 /output/... 形式的 URL 映射回磁盘文件并删除。

    安全约束:仅删除 output 目录内的文件;resolve 后越界(目录穿越)一律拒绝。
    返回是否真的删掉了一个文件。
    """
    if not url or not url.startswith("/output/"):
        return False
    rel = url[len("/output/"):]
    base = settings.output_path  # 已 resolve 的 pathlib Path
    target = (base / rel).resolve()
    try:
        target.relative_to(base)
    except ValueError:
        logger.warning("refuse to delete outside output dir: %s", url)
        return False
    if target.is_file():
        target.unlink()
        return True
    return False


@router.delete("/{record_id}")
async def delete_history_item(
    record_id: str = Path(..., min_length=1),
) -> JSONResponse:
    """删除一条历史记录 + 磁盘上的结果图 / 上传参考图(generate / poster 通用)。"""
    with session_scope() as s:
        row = s.get(GenerationRecord, record_id)
        if row is None:
            raise ApiException(
                error="not_found",
                message=f"history item {record_id} not found",
                status_code=404,
            )

        # 收集要删的磁盘文件:结果图 + 上传的产品/参考图
        urls: list[str | None] = [
            img.get("url")
            for img in (row.images_json or [])
            if isinstance(img, dict)
        ]
        urls.append(row.reference_image_url)

        removed = 0
        for u in urls:
            try:
                if _delete_output_file(u):
                    removed += 1
            except OSError as e:  # 文件被占用 / 权限等,不阻断删库
                logger.warning("delete file failed url=%s err=%s", u, e)

        s.delete(row)
        s.flush()

    logger.info("deleted history %s · files removed=%d", record_id, removed)
    return JSONResponse(content={"id": record_id, "deleted": True})
