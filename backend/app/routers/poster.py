"""POST /api/poster/generate · 海报板块真出图(见 decisions D13)

链路:
    1. multipart: productImage(File) + logoImage(File,可选) + payload(JSON 含 selection)
    2. compile_poster(selection) → prompt
    3. generate_batch(prompt, n=1, aspect=format, reference_images=[product, logo?]) → 1 张
    4. 落库 GenerationRecord(type="poster")
    5. audit log + 返回 PosterGenerateResponse

logo 作附加参考图,交给模型融合(不程序精贴,见 D13)。
"""
from __future__ import annotations

import json
import logging
import time
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Annotated

from fastapi import APIRouter, File, Form, Request, UploadFile
from fastapi.responses import JSONResponse

from app.audit_log import log_event
from app.config import settings
from app.db import session_scope
from app.db_models import GenerationRecord
from app.exceptions import ApiException
from app.image_gen import ReferenceFile, generate_batch
from app.models import dump_camel
from app.poster_compiler import compile_poster
from app.poster_models import (
    PosterGeneratedImage,
    PosterGenerateRequestPayload,
    PosterGenerateResponse,
)
from app.reference_analyzer import mime_for_ext

logger = logging.getLogger("funme.poster")

router = APIRouter(prefix="/api/poster", tags=["poster"])

_UPLOAD_DIR = "uploads"
_ALLOWED_EXT = {".jpg", ".jpeg", ".png", ".webp"}
_MAX_BYTES = 10 * 1024 * 1024

_MODERATION_MARKERS = ("moderation_blocked", "safety system", "safety_violations")


def _is_moderation_error(t: str) -> bool:
    low = t.lower()
    return any(m in low for m in _MODERATION_MARKERS)


def _is_timeout_error(t: str) -> bool:
    low = t.lower()
    return "timeout" in low or "timed out" in low


async def _read_validated(file: UploadFile, label: str) -> tuple[bytes, str]:
    raw = await file.read()
    if not raw:
        raise ApiException("empty_image", f"{label}不能为空", 400)
    if len(raw) > _MAX_BYTES:
        raise ApiException("file_too_large", f"{label}超过 {_MAX_BYTES // (1024 * 1024)} MB", 413)
    ext = Path(file.filename or "").suffix.lower()
    if ext not in _ALLOWED_EXT:
        raise ApiException(
            "invalid_file_type",
            f"{label}不支持的格式 {ext or '(无)'};请用 JPG / PNG / WebP",
            400,
        )
    return raw, ext


def _save_bytes(raw: bytes, ext: str) -> str:
    name = f"{uuid.uuid4().hex}{ext}"
    dest = settings.output_path / _UPLOAD_DIR / name
    dest.parent.mkdir(parents=True, exist_ok=True)
    dest.write_bytes(raw)
    return f"/output/{_UPLOAD_DIR}/{name}"


@router.post("/generate")
async def poster_generate(
    request: Request,
    productImage: Annotated[UploadFile, File(...)],
    payload: Annotated[str, Form(...)],
    logoImage: Annotated[UploadFile | None, File()] = None,
) -> JSONResponse:
    rid = getattr(request.state, "request_id", f"req_{uuid.uuid4().hex[:12]}")
    started_wall = time.perf_counter()

    # 1) payload
    try:
        payload_obj = json.loads(payload)
    except json.JSONDecodeError as e:
        raise ApiException("invalid_payload", f"payload is not JSON: {e}", 400)
    req_payload = PosterGenerateRequestPayload.model_validate(payload_obj)
    sel = req_payload.selection

    # 2) 产品图(必传,作 image_edit 主图)
    raw, ext = await _read_validated(productImage, "产品图")
    product_url = _save_bytes(raw, ext)
    ref_files: list[ReferenceFile] = [(f"product{ext}", raw, mime_for_ext(ext))]

    # 3) 商标 logo(可选,作附加参考图;模型融合,见 D13)
    if sel.logo_enabled and logoImage is not None:
        logo_raw, logo_ext = await _read_validated(logoImage, "商标")
        ref_files.append((f"logo{logo_ext}", logo_raw, mime_for_ext(logo_ext)))

    # 4) compile
    compiled = compile_poster(sel)
    logger.info("rid=%s · poster compiled tokens≈%d refs=%d", rid, compiled.estimated_tokens, len(ref_files))

    # 5) 真出图(单图,format 作 aspect → image_gen 映射 size + 裁切)
    try:
        batch = await generate_batch(
            compiled.final_prompt,
            n=1,
            aspect=sel.format,
            quality=settings.image_quality,
            reference_images=ref_files,
            input_fidelity=settings.image_input_fidelity,
        )
    except Exception as e:
        log_event({
            "ts": datetime.now(timezone.utc).isoformat(),
            "rid": rid, "kind": "poster",
            "error": f"{type(e).__name__}: {e}",
            "elapsed_seconds": round(time.perf_counter() - started_wall, 3),
        })
        if _is_moderation_error(str(e)):
            raise ApiException(
                "content_moderation_blocked",
                "参考图或文案被 OpenAI 安全系统拦截,请更换后重试。", 400,
            )
        if _is_timeout_error(str(e)):
            raise ApiException(
                "image_generation_timeout",
                "海报生成超时(gpt-image-2 高保真约 90s),请稍后重试。", 504,
            )
        raise ApiException(
            "image_generation_failed",
            f"海报生成失败:{type(e).__name__}: {e}", 502,
        )

    # 6) images
    images = [PosterGeneratedImage(url=img.url, seed=img.seed) for img in batch.images]

    # 7) 落库(type=poster,共用 generation_record 表)
    record = GenerationRecord(
        id=rid,
        selection_json=dump_camel(sel),
        compiled_json=dump_camel(compiled),
        images_json=[i.model_dump(by_alias=True) for i in images],
        cost_usd=batch.total_cost_usd,
        elapsed_seconds=batch.elapsed_seconds,
        model=batch.model,
        is_favorited=False,
        reference_image_url=product_url,
        mode="generate",
        record_type="poster",
    )
    with session_scope() as s:
        s.add(record)
        s.flush()

    # 8) audit
    log_event({
        "ts": datetime.now(timezone.utc).isoformat(),
        "rid": rid, "kind": "poster", "record_id": rid,
        "format": sel.format, "model": batch.model, "size": batch.size,
        "logo": bool(sel.logo_enabled and len(ref_files) > 1),
        "reference_count": len(ref_files),
        "token_estimate": compiled.estimated_tokens,
        "cost_usd": round(batch.total_cost_usd, 6),
        "elapsed_seconds": round(batch.elapsed_seconds, 3),
        "batch_id": batch.batch_id,
        "image_urls": [img.url for img in batch.images],
        "final_prompt_head": compiled.final_prompt[:200],
    })

    # 9) response
    resp = PosterGenerateResponse(
        requestId=rid,
        compiled=compiled,
        images=images,
        costUsd=batch.total_cost_usd,
        elapsedSeconds=batch.elapsed_seconds,
    )
    return JSONResponse(content=dump_camel(resp))
