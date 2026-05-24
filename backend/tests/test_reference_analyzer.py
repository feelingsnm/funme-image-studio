"""reference_analyzer 单测 · mock 掉 litellm.completion,不烧 API

覆盖:
- 5 类各自的 JSON → ReferenceLock 字段映射(camelCase 对齐)
- referenceType 非法 → 收敛为 other
- confidence 越界 / 缺失 → 收敛到 [0,1] / 0.5
- 模型返回非 JSON → 退化为 other + confidence 0.3,不抛
- imageUrl 由后端注入(模型不产出落盘路径)

真 GPT-4V 调用见 scripts/smoke_test_reference.py(需 API key + 真图)。
"""
from __future__ import annotations

import json
from types import SimpleNamespace

import pytest

from app import reference_analyzer
from app.reference_analyzer import analyze_reference_image, mime_for_ext


def _fake_completion(payload: object):
    """构造 litellm.completion 的返回壳:resp.choices[0].message.content = JSON 字符串"""
    content = payload if isinstance(payload, str) else json.dumps(payload)
    message = SimpleNamespace(content=content)
    choice = SimpleNamespace(message=message)
    return SimpleNamespace(choices=[choice])


@pytest.fixture
def patch_completion(monkeypatch):
    """返回一个 setter:传入 payload,后续 analyze 调用就返回它"""

    def _set(payload: object):
        monkeypatch.setattr(
            reference_analyzer.litellm,
            "completion",
            lambda *a, **k: _fake_completion(payload),
        )

    return _set


# ============================================================
# MIME 映射
# ============================================================

@pytest.mark.parametrize(
    "ext,expected",
    [
        (".jpg", "image/jpeg"),
        (".JPEG", "image/jpeg"),
        (".png", "image/png"),
        (".webp", "image/webp"),
        (".bin", "image/jpeg"),  # 兜底
    ],
)
def test_mime_for_ext(ext, expected):
    assert mime_for_ext(ext) == expected


# ============================================================
# 5 类字段映射
# ============================================================

def test_product_mapping(patch_completion):
    patch_completion({
        "referenceType": "product",
        "confidence": 0.88,
        "preservedSubject": ["3-blade fan head", "compact handle"],
        "forbiddenChanges": ["no folding fan", "no warped logo"],
        "freeformDescription": "a white handheld electric fan",
        "productType": "handheld electric fan",
        "colorScheme": ["white", "cream matte"],
        "logoText": "funme",
        "screenText": "100",
    })
    lock, conf = analyze_reference_image(b"x", mime="image/png", image_url="/output/uploads/a.png")

    assert conf == 0.88
    assert lock.reference_type == "product"
    assert lock.confidence == 0.88
    assert lock.image_url == "/output/uploads/a.png"
    assert lock.product_type == "handheld electric fan"
    assert lock.color_scheme == ["white", "cream matte"]
    assert lock.logo_text == "funme"
    assert lock.screen_text == "100"
    assert lock.preserved_subject == ["3-blade fan head", "compact handle"]


def test_scene_mapping(patch_completion):
    patch_completion({
        "referenceType": "scene",
        "confidence": 0.7,
        "preservedSubject": ["golden hour light"],
        "forbiddenChanges": ["no harsh midday sun"],
        "freeformDescription": "a warm beach at sunset",
        "sceneType": "golden hour beach scene",
        "lightingMood": "warm amber rim light",
        "colorPalette": ["warm orange", "cyan shadow"],
        "styleHint": "Vogue editorial film grain",
    })
    lock, conf = analyze_reference_image(b"x", mime="image/jpeg", image_url="/output/uploads/b.jpg")

    assert lock.reference_type == "scene"
    assert lock.scene_type == "golden hour beach scene"
    assert lock.lighting_mood == "warm amber rim light"
    assert lock.color_palette == ["warm orange", "cyan shadow"]
    assert lock.style_hint == "Vogue editorial film grain"
    # product 专属字段保持默认空
    assert lock.product_type == ""


def test_portrait_mapping(patch_completion):
    patch_completion({
        "referenceType": "portrait",
        "confidence": 0.92,
        "preservedSubject": ["face geometry", "hairstyle"],
        "forbiddenChanges": ["no changed identity"],
        "freeformDescription": "a young woman portrait",
        "subjectType": "young East Asian woman",
        "ageRange": "20s",
        "gender": "female",
        "outfit": "beige trench coat",
        "keyFeatures": ["almond eyes", "gold earrings"],
    })
    lock, _ = analyze_reference_image(b"x", mime="image/png", image_url="/output/uploads/c.png")

    assert lock.reference_type == "portrait"
    assert lock.subject_type == "young East Asian woman"
    assert lock.age_range == "20s"
    assert lock.gender == "female"
    assert lock.outfit == "beige trench coat"
    assert lock.key_features == ["almond eyes", "gold earrings"]


def test_vintage_photo_mapping(patch_completion):
    patch_completion({
        "referenceType": "vintage_photo",
        "confidence": 0.81,
        "preservedSubject": ["two people standing"],
        "forbiddenChanges": ["no added faces"],
        "freeformDescription": "a faded 1960s family photo",
        "era": "1960s",
        "damageType": ["faded", "scratched", "color shift"],
        "restorationHints": "remove scratches, preserve sepia warmth",
    })
    lock, _ = analyze_reference_image(b"x", mime="image/jpeg", image_url="/output/uploads/d.jpg")

    assert lock.reference_type == "vintage_photo"
    assert lock.era == "1960s"
    assert lock.damage_type == ["faded", "scratched", "color shift"]
    assert lock.restoration_hints == "remove scratches, preserve sepia warmth"


def test_other_mapping(patch_completion):
    patch_completion({
        "referenceType": "other",
        "confidence": 0.5,
        "preservedSubject": ["abstract pattern"],
        "forbiddenChanges": ["no text"],
        "freeformDescription": "an abstract colorful texture",
    })
    lock, _ = analyze_reference_image(b"x", mime="image/png", image_url="/output/uploads/e.png")

    assert lock.reference_type == "other"
    assert lock.freeform_description == "an abstract colorful texture"


# ============================================================
# 收敛 / 退化
# ============================================================

def test_invalid_type_falls_back_to_other(patch_completion):
    patch_completion({
        "referenceType": "food",  # 非法
        "confidence": 0.6,
        "freeformDescription": "a bowl of noodles",
    })
    lock, _ = analyze_reference_image(b"x", mime="image/png", image_url="/output/uploads/f.png")
    assert lock.reference_type == "other"


def test_confidence_clamped(patch_completion):
    patch_completion({
        "referenceType": "product",
        "confidence": 1.7,  # 越界
        "productType": "mug",
    })
    lock, conf = analyze_reference_image(b"x", mime="image/png", image_url="/output/uploads/g.png")
    assert conf == 1.0
    assert lock.confidence == 1.0


def test_missing_confidence_defaults(patch_completion):
    patch_completion({"referenceType": "product", "productType": "mug"})
    _, conf = analyze_reference_image(b"x", mime="image/png", image_url="/output/uploads/h.png")
    assert conf == 0.5


def test_non_json_degrades_gracefully(patch_completion):
    patch_completion("sorry, I can't help with that")  # 非 JSON 文本
    lock, conf = analyze_reference_image(b"x", mime="image/png", image_url="/output/uploads/i.png")
    assert lock.reference_type == "other"
    assert conf == 0.3
    assert lock.image_url == "/output/uploads/i.png"


def test_json_array_degrades_gracefully(patch_completion):
    patch_completion("[1, 2, 3]")  # 合法 JSON 但不是 object
    lock, conf = analyze_reference_image(b"x", mime="image/png", image_url="/output/uploads/j.png")
    assert lock.reference_type == "other"
    assert conf == 0.3
