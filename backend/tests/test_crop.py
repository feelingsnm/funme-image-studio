"""Phase 4 · Pillow 中心裁切单测 · 纯函数,不烧 API

覆盖:
- resolve_target_size:preset / 自定义 WxH / auto / 未知
- _crop_to_aspect:输出精确像素 + 比例正确 + 源==目标原样返回
"""
from __future__ import annotations

import io

import pytest
from PIL import Image

from app.image_gen import _crop_to_aspect, resolve_target_size


def _png(w: int, h: int) -> bytes:
    img = Image.new("RGB", (w, h), (123, 80, 40))
    out = io.BytesIO()
    img.save(out, format="PNG")
    return out.getvalue()


def _size(raw: bytes) -> tuple[int, int]:
    return Image.open(io.BytesIO(raw)).size


# ============================================================
# resolve_target_size
# ============================================================

@pytest.mark.parametrize(
    "aspect,expected",
    [
        ("1:1", (1024, 1024)),
        ("4:5", (1024, 1280)),
        ("9:16", (1080, 1920)),
        ("16:9", (1920, 1080)),
        ("1080x1350", (1080, 1350)),
        ("1500x2000", (1500, 2000)),
        ("auto", None),
        ("", None),
        ("garbage", None),
        ("0x100", None),       # 非正 → None
        ("100xabc", None),     # 解析失败 → None
    ],
)
def test_resolve_target_size(aspect, expected):
    assert resolve_target_size(aspect) == expected


# ============================================================
# _crop_to_aspect
# ============================================================

def test_crop_to_custom_pixels_exact():
    # 模型出 1024x1536(竖),裁到自定义 1080x1350
    raw = _png(1024, 1536)
    out = _crop_to_aspect(raw, 1080, 1350)
    assert _size(out) == (1080, 1350)


def test_crop_landscape_source_to_portrait_target():
    raw = _png(1536, 1024)  # 横
    out = _crop_to_aspect(raw, 1024, 1280)  # 4:5 竖
    assert _size(out) == (1024, 1280)


def test_crop_source_equals_target_returns_original():
    raw = _png(1024, 1024)
    out = _crop_to_aspect(raw, 1024, 1024)
    assert out is raw  # 原样返回,不重编码


def test_crop_preserves_target_ratio():
    raw = _png(1024, 1024)
    out = _crop_to_aspect(raw, 1920, 1080)  # 16:9
    w, h = _size(out)
    assert (w, h) == (1920, 1080)
    assert abs(w / h - 16 / 9) < 0.001


# ============================================================
# generate_batch 落盘前应用裁切(mock generate_one,不烧 API)
# ============================================================

def test_generate_batch_applies_crop(monkeypatch, tmp_path):
    import asyncio

    from app import image_gen

    # mock 掉真 litellm 调用,返回固定 1024x1536 模型出图
    monkeypatch.setattr(image_gen, "generate_one", lambda *a, **k: (_png(1024, 1536), 0.01))

    batch = asyncio.run(
        image_gen.generate_batch(
            "a prompt",
            n=2,
            aspect="1080x1350",  # 自定义 px
            output_dir=tmp_path,
            reference_images=[("r.png", b"x", "image/png")],
        )
    )
    assert len(batch.images) == 2
    for img in batch.images:
        assert _size(img.file_path.read_bytes()) == (1080, 1350), "落盘文件必须是精确自定义像素"
