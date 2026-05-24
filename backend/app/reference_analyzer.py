"""参考图分析 · 接 litellm → GPT-4V(vision)· T3.1

链路:
    上传图 bytes → base64 data URI → litellm.completion(vision_model)
    → 结构化 JSON(5 类 referenceType + 类型专属字段)→ ReferenceLock

设计原则(对齐 decisions §D2 / §D5):
- referenceType 5 类:product / scene / portrait / vintage_photo / other,GPT-4V 自动识别
- 只输出**自然语言短句**进 ReferenceLock(不要数字 / 百分比 / hex)
- preservedSubject / forbiddenChanges 是 5 类通用的"主体保留 / 禁止变形"约束,
  Phase 3 (T3.2) 会把它们连同参考图 bytes 一起真传给图像模型
- 模型名从 Settings.vision_model(默认 gpt-4o),provider-agnostic

健壮性:
- JSON 解析失败 / referenceType 非法 → 退化为 other + 低 confidence,绝不 500
- logoText / screenText 只在清晰可读时才填(prompt 里有约束)
"""
from __future__ import annotations

import base64
import json
import logging
from typing import Any

import litellm

from app.config import settings
from app.models import ReferenceLock

logger = logging.getLogger("funme.reference_analyzer")

# 合法的 5 类(与 frontend/lib/types.ts::ReferenceType 一致)
_VALID_TYPES = {"product", "scene", "portrait", "vintage_photo", "other"}

_MIME_BY_EXT: dict[str, str] = {
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png",
    ".webp": "image/webp",
}


def mime_for_ext(ext: str) -> str:
    """文件扩展名 → image MIME,兜底 image/jpeg"""
    return _MIME_BY_EXT.get(ext.lower(), "image/jpeg")


# GPT-4V 分类指令 · 用英文(token 省 + 与 compiler 输出语言一致)
_SYSTEM_PROMPT = """\
You are a visual reference analyzer for an AI image-generation studio. \
Given ONE uploaded reference image, classify it into exactly ONE of 5 types \
and extract structured attributes that will later guide regeneration while \
preserving the subject.

Types:
- product: a commercial product is the main subject (gadget, bottle, appliance, \
apparel shot as a product). Pick this if there is a clear single hero object to sell.
- scene: an environment / mood / style reference with no single product hero \
(landscape, interior, editorial vibe, lighting study).
- portrait: a person or model is the main subject.
- vintage_photo: an old, faded, scratched or aged photograph to be restored.
- other: none of the above fits.

Return ONLY a raw JSON object (no markdown fences, no prose) with these keys:
- referenceType: one of "product" | "scene" | "portrait" | "vintage_photo" | "other"
- confidence: number 0-1, how sure you are of the type
- preservedSubject: array of 2-5 short English phrases — the exact features / \
structure that MUST stay identical in regenerated images
- forbiddenChanges: array of 2-5 short English phrases, each starting with "no " — \
distortions to avoid (e.g. "no warped logo")
- freeformDescription: one short English sentence describing the image (always fill)

Then fill ONLY the block matching the detected referenceType; omit the others:
- product: productType (string), colorScheme (string[]), logoText (string|null), \
screenText (string|null)
- scene: sceneType (string), lightingMood (string), colorPalette (string[]), \
styleHint (string)
- portrait: subjectType (string), ageRange (string), gender (string), \
outfit (string), keyFeatures (string[])
- vintage_photo: era (string), damageType (string[]), restorationHints (string)

Rules:
- Keep every phrase concise (<= 8 words). Use English.
- Only set logoText / screenText if the text is clearly legible; otherwise null.
- Do not invent attributes you cannot actually see.\
"""

_USER_TEXT = "Analyze this reference image and return the JSON object."


def _sanitize(data: dict[str, Any], image_url: str) -> tuple[dict[str, Any], float]:
    """把模型返回的 dict 收敛成可喂给 ReferenceLock.model_validate 的形状。

    - referenceType 非法 → "other"
    - confidence 越界 / 缺失 → 0.5
    - 注入 imageUrl(模型不知道落盘路径)
    """
    rtype = str(data.get("referenceType", "")).strip()
    if rtype not in _VALID_TYPES:
        logger.warning("vision returned invalid referenceType=%r → other", rtype)
        rtype = "other"

    try:
        confidence = float(data.get("confidence", 0.5))
    except (TypeError, ValueError):
        confidence = 0.5
    confidence = max(0.0, min(1.0, confidence))

    cleaned = dict(data)
    cleaned["referenceType"] = rtype
    cleaned["confidence"] = confidence
    cleaned["imageUrl"] = image_url
    return cleaned, confidence


def analyze_reference_image(
    raw: bytes,
    *,
    mime: str,
    image_url: str,
    model: str | None = None,
    timeout: float = 60.0,
) -> tuple[ReferenceLock, float]:
    """同步调一次 GPT-4V 分析,返回 (ReferenceLock, confidence)。

    解析失败时退化为 other + confidence 0.3,不抛(让 router 仍返回 200,
    前端靠 confidence < 0.6 提示用户检查)。
    """
    use_model = model or settings.vision_model
    b64 = base64.b64encode(raw).decode("ascii")
    data_uri = f"data:{mime};base64,{b64}"

    resp = litellm.completion(
        model=use_model,
        messages=[
            {"role": "system", "content": _SYSTEM_PROMPT},
            {
                "role": "user",
                "content": [
                    {"type": "text", "text": _USER_TEXT},
                    {"type": "image_url", "image_url": {"url": data_uri}},
                ],
            },
        ],
        response_format={"type": "json_object"},
        temperature=0.2,
        api_key=settings.openai_api_key,
        timeout=timeout,
    )

    content = (resp.choices[0].message.content or "").strip()
    try:
        data = json.loads(content)
        if not isinstance(data, dict):
            raise ValueError("vision JSON 不是 object")
    except (json.JSONDecodeError, ValueError) as e:
        logger.warning("vision JSON 解析失败(%s),退化为 other · head=%r", e, content[:120])
        fallback = ReferenceLock(
            referenceType="other",
            imageUrl=image_url,
            confidence=0.3,
            freeformDescription="reference image (auto-analysis unavailable)",
        )
        return fallback, 0.3

    cleaned, confidence = _sanitize(data, image_url)
    lock = ReferenceLock.model_validate(cleaned)

    logger.info(
        "analyze_reference · model=%s type=%s confidence=%.2f bytes=%d",
        use_model, lock.reference_type, confidence, len(raw),
    )
    return lock, confidence
