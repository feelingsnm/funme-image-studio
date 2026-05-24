"""compositor 单测 · T3b.2.1

- BBox.to_pixels:归一化 → 像素 + 夹到画布内
- composite_product:真 Pillow 合成(内存图)—— 居中放置 / 尊重 alpha / 保持长宽比
- detect_product_bbox:mock litellm,JSON → BBox 映射 / 越界 clamp / 非法 → None / 异常 → None

真 gpt-4o bbox + 真合成验证见 scripts/smoke_composite.py(需 API key + 生成图 + 去背产品图)。
"""
from __future__ import annotations

import io
import json
from types import SimpleNamespace

import pytest
from PIL import Image

from app import compositor
from app.compositor import BBox, composite_product, detect_product_bbox


def _png(color, size, mode="RGB") -> bytes:
    buf = io.BytesIO()
    Image.new(mode, size, color).save(buf, "PNG")
    return buf.getvalue()


def _open(raw: bytes) -> Image.Image:
    return Image.open(io.BytesIO(raw)).convert("RGB")


# ============================================================
# BBox.to_pixels
# ============================================================

def test_bbox_to_pixels_full():
    assert BBox(0, 0, 1, 1).to_pixels(100, 200) == (0, 0, 100, 200)


def test_bbox_to_pixels_centered():
    assert BBox(0.25, 0.25, 0.5, 0.5).to_pixels(100, 100) == (25, 25, 50, 50)


def test_bbox_to_pixels_clamps_overflow():
    # 右下越界 → box 尺寸被夹到画布内
    left, top, w, h = BBox(0.8, 0.8, 0.5, 0.5).to_pixels(100, 100)
    assert (left, top) == (80, 80)
    assert left + w <= 100 and top + h <= 100
    assert w >= 1 and h >= 1


# ============================================================
# composite_product · 真合成
# ============================================================

def test_composite_places_product_in_bbox():
    base = _png((255, 0, 0), (100, 100))            # 红底
    product = _png((0, 0, 255, 255), (40, 40), "RGBA")  # 蓝产品(不透明)
    out = _open(composite_product(base, product, BBox(0.3, 0.3, 0.4, 0.4)))

    assert out.getpixel((50, 50)) == (0, 0, 255)    # bbox 中心 = 产品
    assert out.getpixel((5, 5)) == (255, 0, 0)      # 角落 = 底色


def test_composite_respects_alpha():
    base = _png((255, 0, 0), (100, 100))
    # 产品:左半不透明蓝,右半全透明
    prod = Image.new("RGBA", (40, 40), (0, 0, 0, 0))
    for x in range(20):
        for y in range(40):
            prod.putpixel((x, y), (0, 0, 255, 255))
    buf = io.BytesIO()
    prod.save(buf, "PNG")

    out = _open(composite_product(base, buf.getvalue(), BBox(0.0, 0.0, 1.0, 1.0)))
    # 产品 40x40 contain 进 100x100 → scale 2.5 → 100x100,paste (0,0)
    assert out.getpixel((25, 50)) == (0, 0, 255)    # 左半(不透明)→ 蓝
    assert out.getpixel((75, 50)) == (255, 0, 0)    # 右半(透明)→ 露底红


def test_composite_preserves_aspect_ratio():
    base = _png((255, 0, 0), (100, 100))
    product = _png((0, 0, 255, 255), (20, 40), "RGBA")  # 高瘦
    out = _open(composite_product(base, product, BBox(0.0, 0.0, 1.0, 1.0)))
    # contain:scale=min(100/20,100/40)=2.5 → 50x100,水平居中 paste_x=(100-50)//2=25
    assert out.getpixel((50, 50)) == (0, 0, 255)    # 中心 = 蓝
    assert out.getpixel((5, 50)) == (255, 0, 0)     # x=5 < 25,左侧留白 = 红(没被拉伸铺满)
    assert out.getpixel((95, 50)) == (255, 0, 0)    # x=95 > 75,右侧留白 = 红


def test_composite_output_is_png():
    out = composite_product(_png((0, 0, 0), (50, 50)), _png((1, 1, 1, 255), (10, 10), "RGBA"),
                            BBox(0.2, 0.2, 0.6, 0.6))
    assert out.startswith(b"\x89PNG\r\n\x1a\n")


# ============================================================
# detect_product_bbox · mock
# ============================================================

def _fake_completion(payload: object):
    content = payload if isinstance(payload, str) else json.dumps(payload)
    message = SimpleNamespace(content=content)
    return SimpleNamespace(choices=[SimpleNamespace(message=message)])


@pytest.fixture
def patch_completion(monkeypatch):
    def _set(payload: object):
        monkeypatch.setattr(
            compositor.litellm, "completion",
            lambda *a, **k: _fake_completion(payload),
        )
    return _set


def test_detect_bbox_mapping(patch_completion):
    patch_completion({"x": 0.3, "y": 0.2, "w": 0.4, "h": 0.6})
    bbox = detect_product_bbox(b"gen", b"ref")
    assert bbox == BBox(0.3, 0.2, 0.4, 0.6)


def test_detect_bbox_clamps_out_of_range(patch_completion):
    patch_completion({"x": -0.5, "y": 1.8, "w": 0.4, "h": 0.5})
    bbox = detect_product_bbox(b"gen", b"ref")
    assert bbox is not None
    assert bbox.x == 0.0 and bbox.y == 1.0


def test_detect_bbox_zero_size_returns_none(patch_completion):
    patch_completion({"x": 0.3, "y": 0.3, "w": 0.0, "h": 0.5})
    assert detect_product_bbox(b"gen", b"ref") is None


def test_detect_bbox_non_json_returns_none(patch_completion):
    patch_completion("sorry, no box")
    assert detect_product_bbox(b"gen", b"ref") is None


def test_detect_bbox_array_returns_none(patch_completion):
    patch_completion("[0.1, 0.2]")
    assert detect_product_bbox(b"gen", b"ref") is None


def test_detect_bbox_call_error_returns_none(monkeypatch):
    def _boom(*a, **k):
        raise RuntimeError("vision down")
    monkeypatch.setattr(compositor.litellm, "completion", _boom)
    assert detect_product_bbox(b"gen", b"ref") is None
