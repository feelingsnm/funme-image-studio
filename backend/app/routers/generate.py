"""POST /api/generate · 真出图(T2.4 替换 mock 版)

链路:
    1. 接 multipart referenceImage(File) + payload(JSON 包 selection + mode)
    2. compile_selection(selection) → CompiledPrompt
    3. generate_batch(prompt, n, aspect) → N 张图(asyncio.to_thread 并行)
    4. 落库 GenerationRecord
    5. 落 audit log JSON 行
    6. 返回 GenerateResponse

注意:
- 参考图 bytes 当前**不传给图像模型**(prompt-only),Phase 3 (T3.2) 才补。
  这里只把上传图落盘 → reference_image_url 入库(供 Phase 3 取回)
- edit 模式 v1a 不支持 → raise 422
- 任一子任务失败 → 整批 raise,不落部分成功记录(对齐 PRD §8.4)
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
from app.models import (
    GeneratedImage,
    GenerateRequestPayload,
    GenerateResponse,
    dump_camel,
)
from app.reference_analyzer import mime_for_ext
from app.semantic_compiler import compile_selection

logger = logging.getLogger("funme.generate")

router = APIRouter(prefix="/api/generate", tags=["generate"])

_UPLOAD_DIR = "uploads"
_ALLOWED_EXT = {".jpg", ".jpeg", ".png", ".webp"}
_MAX_BYTES = 10 * 1024 * 1024

# OpenAI 图像 API 内容审核拦截的特征串(litellm 透传 OpenAIException 文本)
_MODERATION_MARKERS = ("moderation_blocked", "safety system", "safety_violations")


def _is_moderation_error(err_text: str) -> bool:
    """判断异常文本是否为 OpenAI 内容审核拦截(而非真程序/网络错误)。"""
    low = err_text.lower()
    return any(m in low for m in _MODERATION_MARKERS)


def _is_timeout_error(err_text: str) -> bool:
    """判断异常文本是否为请求超时(litellm.Timeout / connection timed out)。"""
    low = err_text.lower()
    return "timeout" in low or "timed out" in low


def _save_reference_bytes(file: UploadFile, raw: bytes) -> tuple[str, str]:
    """落盘到 output/uploads/<uuid>.<ext>,返回 (相对 URL, ext)。

    ext 供调用方推断 MIME 并构造参考图 bytes tuple(Phase 3 真传给图像模型)。
    """
    ext = Path(file.filename or "").suffix.lower() or ".bin"
    if ext not in _ALLOWED_EXT:
        raise ApiException(
            error="invalid_file_type",
            message=f"Unsupported file extension: {ext}",
            status_code=400,
        )
    name = f"{uuid.uuid4().hex}{ext}"
    dest = settings.output_path / _UPLOAD_DIR / name
    dest.parent.mkdir(parents=True, exist_ok=True)
    dest.write_bytes(raw)
    return f"/output/{_UPLOAD_DIR}/{name}", ext


@router.post("")
async def generate(
    request: Request,
    referenceImage: Annotated[UploadFile, File(...)],
    payload: Annotated[str, Form(...)],
    referenceImages: Annotated[list[UploadFile] | None, File()] = None,
) -> JSONResponse:
    rid = getattr(request.state, "request_id", f"req_{uuid.uuid4().hex[:12]}")
    started_wall = time.perf_counter()

    # 1) 解析 payload
    try:
        payload_obj = json.loads(payload)
    except json.JSONDecodeError as e:
        raise ApiException("invalid_payload", f"payload is not JSON: {e}", 400)

    req_payload = GenerateRequestPayload.model_validate(payload_obj)

    # v1a 期间禁止 edit 模式(对齐 CLAUDE.md / decisions §D11)
    if req_payload.mode == "edit":
        raise ApiException(
            error="not_implemented",
            message="edit 模式将在 v1b 启用,v1a 期间只支持 generate",
            status_code=422,
        )

    # 2) 读上传文件 + 校验
    raw = await referenceImage.read()
    if not raw:
        raise ApiException("empty_reference_image", "referenceImage 不能为空", 400)
    if len(raw) > _MAX_BYTES:
        raise ApiException(
            "file_too_large",
            f"File exceeds {_MAX_BYTES // (1024*1024)} MB limit",
            413,
        )
    reference_url, main_ext = _save_reference_bytes(referenceImage, raw)

    # 2b) 构造参考图 bytes tuple 列表(主图 + 可选额外图)· Phase 3 真传给图像模型
    #     主图必传(generate 永远是参考图驱动);额外图按上传顺序追加。
    ref_files: list[ReferenceFile] = [
        (f"reference{main_ext}", raw, mime_for_ext(main_ext))
    ]
    for extra in referenceImages or []:
        extra_raw = await extra.read()
        if not extra_raw:
            continue
        if len(extra_raw) > _MAX_BYTES:
            raise ApiException(
                "file_too_large",
                f"Extra reference exceeds {_MAX_BYTES // (1024*1024)} MB limit",
                413,
            )
        extra_ext = Path(extra.filename or "").suffix.lower()
        if extra_ext not in _ALLOWED_EXT:
            raise ApiException(
                "invalid_file_type",
                f"Unsupported extra reference type: {extra_ext or '(none)'}",
                400,
            )
        ref_files.append((f"reference{extra_ext}", extra_raw, mime_for_ext(extra_ext)))

    # 3) Compile → final prompt
    compiled = compile_selection(req_payload.selection)
    logger.info(
        "rid=%s · compiled intent=%s tokens≈%d sections=7",
        rid, req_payload.selection.intent, compiled.estimated_tokens,
    )

    # 4) 真出图(N 张并行)
    sel = req_payload.selection
    try:
        batch = await generate_batch(
            compiled.final_prompt,
            n=sel.advanced.n,
            aspect=sel.aspect,
            quality=settings.image_quality,  # P0-B · 配置化(默认 medium),env IMAGE_QUALITY 可覆盖
            reference_images=ref_files,  # T3.2 · 参考图 bytes 真传 → image_edit 主体不变形
            input_fidelity=settings.image_input_fidelity,  # high 保住 logo/人脸(env IMAGE_INPUT_FIDELITY)
        )
    except Exception as e:
        # 任一失败 → 整批回滚,落 audit 错误行
        log_event({
            "ts": datetime.now(timezone.utc).isoformat(),
            "rid": rid,
            "mode": "generate",
            "intent": sel.intent,
            "n": sel.advanced.n,
            "error": f"{type(e).__name__}: {e}",
            "elapsed_seconds": round(time.perf_counter() - started_wall, 3),
        })
        # OpenAI 内容审核拦截:参考图/描述被判定含敏感内容。这不是程序错误,
        # 给用户清晰可操作的提示(原始报错已落 audit log)。
        if _is_moderation_error(str(e)):
            raise ApiException(
                error="content_moderation_blocked",
                message="参考图或描述被 OpenAI 安全系统拦截(检测到敏感/成人内容),"
                        "无法生成。请换一张更适合商业场景的参考图,或调整描述后重试。",
                status_code=400,
            )
        # 超时:gpt-image-2 高保真较慢,n 大时更易触顶(已放宽到 image_timeout_seconds)。
        if _is_timeout_error(str(e)):
            raise ApiException(
                error="image_generation_timeout",
                message=f"生成超时(单图 gpt-image-2 约 60-90s,{sel.advanced.n} 张并行更久)。"
                        "请稍后重试,或减少生成张数。",
                status_code=504,
            )
        raise ApiException(
            error="image_generation_failed",
            message=f"图像生成失败:{type(e).__name__}: {e}",
            status_code=502,
        )

    # 5) 构造 GeneratedImage 列表
    images = [
        GeneratedImage(url=img.url, seed=img.seed)
        for img in batch.images
    ]

    # 6) 落库 · record_id 直接用 request_id,前端 lastResponse.requestId 即是 DB 主键,
    #     toggleFavorite 时能直接拿到正确 id(组件零改动 · D1)
    record_id = rid
    record_payload = GenerationRecord(
        id=record_id,
        selection_json=dump_camel(sel),
        compiled_json=dump_camel(compiled),
        images_json=[img.model_dump(by_alias=True) for img in images],
        cost_usd=batch.total_cost_usd,
        elapsed_seconds=batch.elapsed_seconds,
        model=batch.model,
        is_favorited=False,
        reference_image_url=reference_url,
        parent_image_id=req_payload.edit_parent_image_id,
        mode=req_payload.mode,
    )
    with session_scope() as s:
        s.add(record_payload)
        s.flush()

    # 7) Audit log
    log_event({
        "ts": datetime.now(timezone.utc).isoformat(),
        "rid": rid,
        "record_id": record_id,
        "mode": req_payload.mode,
        "intent": sel.intent,
        "n": sel.advanced.n,
        "model": batch.model,
        "size": batch.size,
        "aspect": sel.aspect,
        "token_estimate": compiled.estimated_tokens,
        "cost_usd": round(batch.total_cost_usd, 6),
        "elapsed_seconds": round(batch.elapsed_seconds, 3),
        "batch_id": batch.batch_id,
        "image_urls": [img.url for img in batch.images],
        "reference_url": reference_url,
        "image_mode": "edit",  # T3.2 起 generate 永远走 image_edit(参考图 bytes 真传)
        "reference_count": len(ref_files),
        "final_prompt_head": compiled.final_prompt[:200],
    })

    # 8) Response
    resp = GenerateResponse(
        requestId=rid,
        mode=req_payload.mode,
        compiled=compiled,
        images=images,
        costUsd=batch.total_cost_usd,
        elapsedSeconds=batch.elapsed_seconds,
        parentImageId=req_payload.edit_parent_image_id,
    )
    return JSONResponse(content=dump_camel(resp))
