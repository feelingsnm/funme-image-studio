"""产品区域合成 · 把真实产品像素贴回生成图的 logo 区 · T3b.2.1(阶段 2 · 2B 合成)

为什么:
    阶段 0 真跑证明(docs/PHASE3B_VERIFICATION.md)——闭环能保住人物/动作/场景/几何,
    但 gpt-image-1 重绘 logo/LCD 文字必崩(4/4 logo=0.00)。要 logo 100% 像素级,
    唯一可靠解是「AI 出人景 + 把真实产品 PNG 合成回产品区域」。

链路:
    生成图(人景,logo 崩) + 去背产品图(RGBA, 真实 logo)
    → gpt-4o 给出产品在生成图里的归一化 bbox
    → Pillow 等比缩放产品 PNG、alpha 合成进 bbox → logo 区 = 真实像素

MVP 约束(诚实):
    生成图里产品若是大角度倾斜 / 透视姿态,正面产品 PNG 直接贴会违和。
    本模块只做 2D 等比缩放 + 居中 alpha 合成,因此真跑时应约束生成「产品尽量正面」。
    任意姿态对齐 / 边缘羽化 / 光照匹配留 T3b.2.2。

去背不在本模块:产品图由上游提供 RGBA 透明 PNG(用户手动去背)。
"""
from __future__ import annotations

import base64
import io
import json
import logging
from dataclasses import dataclass

import litellm
from PIL import Image

from app.config import settings

logger = logging.getLogger("funme.compositor")


@dataclass
class BBox:
    """归一化边界框 · 原点左上,值域 [0,1]。"""

    x: float
    y: float
    w: float
    h: float

    def to_pixels(self, width: int, height: int) -> tuple[int, int, int, int]:
        """→ 像素 (left, top, box_w, box_h),并夹到画布内、保证非零尺寸。"""
        left = round(self.x * width)
        top = round(self.y * height)
        box_w = round(self.w * width)
        box_h = round(self.h * height)
        left = max(0, min(left, width - 1))
        top = max(0, min(top, height - 1))
        box_w = max(1, min(box_w, width - left))
        box_h = max(1, min(box_h, height - top))
        return left, top, box_w, box_h


_BBOX_SYSTEM_PROMPT = """\
You localize a product inside a generated image. You receive TWO images:
- Image 1: the GENERATED scene that contains the product.
- Image 2: the REFERENCE product (so you know exactly what to look for).

Return ONLY a raw JSON object (no markdown, no prose) with the TIGHT bounding box \
of that product as it appears in Image 1, normalized to the image size:
- x: left edge, 0.0-1.0 (fraction of width)
- y: top edge, 0.0-1.0 (fraction of height)
- w: width, 0.0-1.0 (fraction of width)
- h: height, 0.0-1.0 (fraction of height)

Box the whole product (handle + head), not just the logo. If several copies exist, \
pick the largest / most prominent one. Be tight but include the full product.\
"""


def _data_uri(raw: bytes, mime: str = "image/png") -> str:
    return f"data:{mime};base64,{base64.b64encode(raw).decode('ascii')}"


def _clamp01(v: object) -> float:
    try:
        f = float(v)  # type: ignore[arg-type]
    except (TypeError, ValueError):
        return 0.0
    return max(0.0, min(1.0, f))


def detect_product_bbox(
    generated: bytes,
    reference: bytes,
    *,
    generated_mime: str = "image/png",
    reference_mime: str = "image/png",
    model: str | None = None,
    timeout: float = 60.0,
) -> BBox | None:
    """gpt-4o 定位产品在生成图里的归一化 bbox。解析失败/异常 → None(调用方跳过合成,不抛)。"""
    use_model = model or settings.vision_model
    try:
        resp = litellm.completion(
            model=use_model,
            messages=[
                {"role": "system", "content": _BBOX_SYSTEM_PROMPT},
                {
                    "role": "user",
                    "content": [
                        {"type": "text", "text": "Return the product bounding box in Image 1 as JSON."},
                        {"type": "image_url", "image_url": {"url": _data_uri(generated, generated_mime)}},
                        {"type": "image_url", "image_url": {"url": _data_uri(reference, reference_mime)}},
                    ],
                },
            ],
            response_format={"type": "json_object"},
            temperature=0.0,
            api_key=settings.openai_api_key,
            timeout=timeout,
        )
    except Exception as e:  # noqa: BLE001 — 定位失败不抛,合成是可选增强
        logger.warning("bbox detect call error: %s", e)
        return None

    content = (resp.choices[0].message.content or "").strip()
    try:
        data = json.loads(content)
        if not isinstance(data, dict):
            raise ValueError("bbox JSON not an object")
    except (json.JSONDecodeError, ValueError) as e:
        logger.warning("bbox parse failed: %s · head=%r", e, content[:80])
        return None

    bbox = BBox(
        x=_clamp01(data.get("x")),
        y=_clamp01(data.get("y")),
        w=_clamp01(data.get("w")),
        h=_clamp01(data.get("h")),
    )
    if bbox.w <= 0 or bbox.h <= 0:
        logger.warning("bbox has zero size: %s", bbox)
        return None
    logger.info("detect_product_bbox · model=%s bbox=%s", use_model, bbox)
    return bbox


def composite_product(
    generated: bytes,
    product_rgba: bytes,
    bbox: BBox,
) -> bytes:
    """把去背产品 PNG 等比缩放、居中 alpha 合成进生成图的 bbox,返回 PNG bytes。

    - 产品按 contain 适配 bbox(保持长宽比,不拉伸),居中于 bbox。
    - 用产品自带 alpha 作 mask(paste 容忍越界自动裁剪)。
    - 不做羽化 / 光照匹配(T3b.2.2)。
    """
    base = Image.open(io.BytesIO(generated)).convert("RGBA")
    product = Image.open(io.BytesIO(product_rgba)).convert("RGBA")
    width, height = base.size

    left, top, box_w, box_h = bbox.to_pixels(width, height)

    # contain:按比例缩放到能放进 bbox 的最大尺寸
    pw, ph = product.size
    scale = min(box_w / pw, box_h / ph)
    new_w = max(1, round(pw * scale))
    new_h = max(1, round(ph * scale))
    product_resized = product.resize((new_w, new_h), Image.LANCZOS)

    # 在 bbox 内居中
    paste_x = left + (box_w - new_w) // 2
    paste_y = top + (box_h - new_h) // 2

    base.paste(product_resized, (paste_x, paste_y), product_resized)

    out = io.BytesIO()
    base.convert("RGB").save(out, format="PNG")
    return out.getvalue()
