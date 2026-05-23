"""POST /api/reference/analyze · mock 版本

行为对齐 frontend/lib/mock-api.ts::analyzeReference:
- 接收 multipart file
- 落盘到 output/uploads/<uuid>.<ext>
- 返回固定的 funme 风扇 ReferenceLock(productType=handheld electric fan)+ confidence 0.72

Phase 3 会替换为 GPT-4V 真识别(T3.1)。
"""
from __future__ import annotations

import logging
import uuid
from pathlib import Path

from fastapi import APIRouter, File, UploadFile
from fastapi.responses import JSONResponse

from app.config import settings
from app.exceptions import ApiException
from app.models import (
    AnalyzeReferenceResponse,
    ReferenceLock,
    dump_camel,
)

logger = logging.getLogger("funme.reference")

router = APIRouter(prefix="/api/reference", tags=["reference"])

# 同前端 mock-api.ts 的常量
_MOCK_CONFIDENCE = 0.72
_ALLOWED_EXT = {".jpg", ".jpeg", ".png", ".webp"}
_MAX_BYTES = 10 * 1024 * 1024  # 10 MB(对齐 PRD §8.1)


def _save_upload(file: UploadFile, raw: bytes) -> str:
    """落盘到 output/uploads/<uuid>.<ext>,返回相对 URL"""
    ext = Path(file.filename or "").suffix.lower() or ".bin"
    if ext not in _ALLOWED_EXT:
        raise ApiException(
            error="invalid_file_type",
            message=f"Unsupported file extension: {ext}. Allowed: {sorted(_ALLOWED_EXT)}",
            status_code=400,
        )

    name = f"{uuid.uuid4().hex}{ext}"
    dest = settings.output_path / "uploads" / name
    dest.parent.mkdir(parents=True, exist_ok=True)
    dest.write_bytes(raw)
    # 返回相对路径(前端拼 base url),后续 Phase 4 加 /output 静态挂载
    return f"/output/uploads/{name}"


@router.post("/analyze")
async def analyze_reference(file: UploadFile = File(...)) -> JSONResponse:
    raw = await file.read()
    if len(raw) > _MAX_BYTES:
        raise ApiException(
            error="file_too_large",
            message=f"File exceeds {_MAX_BYTES // (1024*1024)} MB limit",
            status_code=413,
        )

    image_url = _save_upload(file, raw)
    logger.info("uploaded reference: %s (%d bytes)", image_url, len(raw))

    lock = ReferenceLock(
        referenceType="product",
        imageUrl=image_url,
        productType="handheld electric fan",
        colorScheme=["white", "cream matte"],
        logoText="funme",
        screenText="100",
        preservedSubject=[
            "3-blade propeller head fully visible",
            "compact handle body",
            "small LCD on the handle",
        ],
        forbiddenChanges=[
            "no paper fan or folding fan",
            "no melted or warped logo",
            "no mirrored LCD digits",
            "no hidden fan blades",
        ],
    )

    resp = AnalyzeReferenceResponse(
        referenceLock=lock,
        confidence=_MOCK_CONFIDENCE,
    )
    return JSONResponse(content=dump_camel(resp))
