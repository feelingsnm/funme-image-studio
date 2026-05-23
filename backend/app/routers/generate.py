"""POST /api/generate · mock 版本

行为对齐 frontend/lib/mock-api.ts::generate:
- multipart:referenceImage(File) + payload(JSON string 包 selection + mode + editParentImageId)
  也接受额外字段 referenceImages 0..3 张(本 mock 不消费,只接受)
- 返回 N 张 picsum 占位 + mock CompiledPrompt + 估算 cost
- Phase 2 会替换为 litellm + OpenAI Image API 真出图(T2.4)
"""
from __future__ import annotations

import json
import logging
import random
import time
import uuid
from typing import Annotated

from fastapi import APIRouter, File, Form, Request, UploadFile
from fastapi.responses import JSONResponse

from app.exceptions import ApiException
from app.models import (
    CompiledPrompt,
    CompiledSections,
    GeneratedImage,
    GenerateRequestPayload,
    GenerateResponse,
    dump_camel,
)

logger = logging.getLogger("funme.generate")

router = APIRouter(prefix="/api/generate", tags=["generate"])

# 对齐前端 mock-api.ts
_IMAGE_UNIT_COST_USD = 0.26
_MOCK_ELAPSED_SECONDS = 1.5


def _build_mock_compiled(intent: str) -> CompiledPrompt:
    """T1.4 mock 版 · T2.1 真 compiler 替换"""
    final = (
        f"[mock {intent}] A nearby photographer captures a product-focused commercial moment. "
        "The featured product is a white cream matte handheld electric fan. "
        "It must keep these structural features: 3-blade propeller head fully visible, compact handle body."
    )
    return CompiledPrompt(
        finalPrompt=final,
        templateId=intent,
        estimatedTokens=180,
        sections=CompiledSections(
            intent=f"[mock {intent}] opening",
            product="The featured product is a handheld electric fan.",
            moment="",
            subject="",
            scene="",
            cinematic="",
            copy="",
            negative="",
        ),
        droppedFields=["advanced.backgroundBlur", "advanced.styleStrength"],
    )


@router.post("")
async def generate(
    request: Request,
    referenceImage: Annotated[UploadFile, File(...)],
    payload: Annotated[str, Form(...)],
) -> JSONResponse:
    # 1) 解析 payload(JSON 字符串)
    try:
        payload_obj = json.loads(payload)
    except json.JSONDecodeError as e:
        raise ApiException(
            error="invalid_payload",
            message=f"payload is not valid JSON: {e}",
            status_code=400,
        )

    req_payload = GenerateRequestPayload.model_validate(payload_obj)
    # 2) 接收参考图 bytes(mock 阶段不消费,只校验非空)
    raw = await referenceImage.read()
    if not raw:
        raise ApiException(
            error="empty_reference_image",
            message="referenceImage must be a non-empty file",
            status_code=400,
        )

    # 3) 构造 N 张占位图 + mock compiled
    n = req_payload.selection.advanced.n
    images = [
        GeneratedImage(
            url=f"https://picsum.photos/seed/{random.randint(0, 1_000_000)}/768/1024",
            seed=random.randint(0, 1_000_000),
        )
        for _ in range(n)
    ]
    compiled = _build_mock_compiled(req_payload.selection.intent)

    # 4) 模拟一点点延迟,让用户看到 loading
    time.sleep(0.3)

    rid = getattr(request.state, "request_id", f"req_{uuid.uuid4().hex[:12]}")
    resp = GenerateResponse(
        requestId=rid,
        mode=req_payload.mode,
        compiled=compiled,
        images=images,
        costUsd=_IMAGE_UNIT_COST_USD * n,
        elapsedSeconds=_MOCK_ELAPSED_SECONDS,
        parentImageId=req_payload.edit_parent_image_id,
    )
    logger.info(
        "mock generate · intent=%s mode=%s n=%d cost=$%.2f reference=%dB",
        req_payload.selection.intent,
        req_payload.mode,
        n,
        resp.cost_usd,
        len(raw),
    )
    return JSONResponse(content=dump_camel(resp))
