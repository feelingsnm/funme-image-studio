"""POST /api/reference/analyze · GPT-4V 真识别(T3.1 替换 mock 版)

链路:
    1. 接收 multipart file + 校验(扩展名 / 大小)
    2. 落盘到 output/uploads/<uuid>.<ext>(bytes 留存,供 Phase 3 generate 真传)
    3. reference_analyzer.analyze_reference_image(bytes) → ReferenceLock + confidence
    4. 返回 AnalyzeReferenceResponse(referenceLock 已含 imageUrl / referenceType / confidence)

注意:
- analyzer 内部解析失败会退化为 other + 低 confidence,不抛 → 这里几乎只在
  litellm 网络 / 鉴权失败时才走 502
- confidence < 0.6 时前端 UI 提示用户检查(契约 §D2)
"""
from __future__ import annotations

import logging
import uuid
from pathlib import Path

from fastapi import APIRouter, File, UploadFile
from fastapi.responses import JSONResponse

from app.config import settings
from app.exceptions import ApiException
from app.models import AnalyzeReferenceResponse, dump_camel
from app.reference_analyzer import analyze_reference_image, mime_for_ext

logger = logging.getLogger("funme.reference")

router = APIRouter(prefix="/api/reference", tags=["reference"])

_ALLOWED_EXT = {".jpg", ".jpeg", ".png", ".webp"}
_MAX_BYTES = 10 * 1024 * 1024  # 10 MB(对齐 PRD §8.1)


def _save_upload(raw: bytes, ext: str) -> str:
    """落盘到 output/uploads/<uuid>.<ext>,返回相对 URL(前端拼 API_BASE)"""
    name = f"{uuid.uuid4().hex}{ext}"
    dest = settings.output_path / "uploads" / name
    dest.parent.mkdir(parents=True, exist_ok=True)
    dest.write_bytes(raw)
    return f"/output/uploads/{name}"


@router.post("/analyze")
async def analyze_reference(file: UploadFile = File(...)) -> JSONResponse:
    # 1) 校验扩展名 + 读 bytes
    ext = Path(file.filename or "").suffix.lower()
    if ext not in _ALLOWED_EXT:
        raise ApiException(
            error="invalid_file_type",
            message=f"Unsupported file extension: {ext or '(none)'}. Allowed: {sorted(_ALLOWED_EXT)}",
            status_code=400,
        )

    raw = await file.read()
    if not raw:
        raise ApiException("empty_reference_image", "file 不能为空", 400)
    if len(raw) > _MAX_BYTES:
        raise ApiException(
            error="file_too_large",
            message=f"File exceeds {_MAX_BYTES // (1024*1024)} MB limit",
            status_code=413,
        )

    # 2) 落盘存档(bytes 留存供 generate 阶段真传)
    image_url = _save_upload(raw, ext)
    logger.info("uploaded reference: %s (%d bytes)", image_url, len(raw))

    # 3) GPT-4V 真识别
    try:
        lock, confidence = analyze_reference_image(
            raw, mime=mime_for_ext(ext), image_url=image_url
        )
    except Exception as e:
        logger.exception("vision analyze failed: %s", e)
        raise ApiException(
            error="reference_analysis_failed",
            message=f"参考图分析失败:{type(e).__name__}: {e}",
            status_code=502,
        )

    resp = AnalyzeReferenceResponse(referenceLock=lock, confidence=confidence)
    return JSONResponse(content=dump_camel(resp))
