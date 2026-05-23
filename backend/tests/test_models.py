"""Pydantic 模型契约测试

每个模型至少 1 个 model_validate 用例,验证:
- camelCase JSON 输入能被解析(模拟前端 fetch body)
- by_alias 序列化回 camelCase
- 必填字段缺失时报错
"""
from __future__ import annotations

import pytest
from pydantic import ValidationError

from app.models import (
    AdvancedControl,
    AnalyzeReferenceResponse,
    ApiErrorEnvelope,
    CinematicDirection,
    CompiledPrompt,
    CopyDirection,
    GenerateResponse,
    GeneratedImage,
    GetHistoryResponse,
    HistoryItem,
    ModuleSelection,
    ProductDirection,
    ReferenceImage,
    ReferenceLock,
    SaveGenerationRequest,
    SceneDirection,
    SubjectDirection,
    ToggleFavoriteRequest,
    dump_camel,
)


# ============================================================
# 复用 fixture · 一份对齐前端 createDefaultSelection 的 ModuleSelection
# ============================================================

@pytest.fixture
def selection_json() -> dict:
    """模拟前端 fetch body · 全 camelCase"""
    return {
        "intent": "lifestyle",
        "productDirection": {
            "scaleHint": "",
            "mustSharp": True,
            "forbidDistortion": True,
        },
        "referenceLock": {
            "imageUrl": "blob:test",
            "productType": "handheld electric fan",
            "colorScheme": ["white", "cream matte"],
            "preservedSubject": ["3-blade propeller"],
            "forbiddenChanges": ["no paper fan"],
            "logoText": "funme",
        },
        "moment": "in_use",
        "subject": {
            "hasPerson": True,
            "personType": "young East Asian woman",
        },
        "scene": {
            "setting": "outdoor",
            "scenery": ["beach"],
        },
        "cinematic": {
            "shootingStyle": "candid documentary",
            "filmGrain": False,
        },
        "copy": {"enabled": False},
        "aspect": "4:5",
        "advanced": {
            "n": 4,
            "realism": "high",
            "referenceImages": [],
        },
    }


@pytest.fixture
def compiled_json() -> dict:
    return {
        "finalPrompt": "A nearby photographer...",
        "templateId": "lifestyle",
        "estimatedTokens": 180,
        "sections": {
            "intent": "A nearby photographer...",
            "product": "The featured product...",
            "moment": "In use.",
            "subject": "A young woman...",
            "scene": "Set at the beach.",
            "cinematic": "Captured with...",
            "copy": "",
            "negative": "",
        },
        "droppedFields": ["advanced.backgroundBlur", "advanced.styleStrength"],
    }


# ============================================================
# ReferenceLock
# ============================================================

class TestReferenceLock:
    def test_minimal_product(self):
        rl = ReferenceLock.model_validate({
            "imageUrl": "blob:test",
            "productType": "fan",
            "colorScheme": ["white"],
            "preservedSubject": [],
            "forbiddenChanges": [],
        })
        assert rl.image_url == "blob:test"
        assert rl.product_type == "fan"
        assert rl.reference_type == "product"  # 默认值

    def test_portrait_type_with_specific_fields(self):
        rl = ReferenceLock.model_validate({
            "referenceType": "portrait",
            "imageUrl": "blob:portrait",
            "subjectType": "young East Asian woman",
            "ageRange": "20s",
            "gender": "female",
            "outfit": "white linen dress",
            "keyFeatures": ["short hair", "smile"],
            # product 字段空也合法(扁平 optional)
            "productType": "",
            "colorScheme": [],
            "preservedSubject": [],
            "forbiddenChanges": [],
        })
        assert rl.subject_type == "young East Asian woman"
        assert rl.key_features == ["short hair", "smile"]

    def test_camel_roundtrip(self):
        data = {
            "imageUrl": "blob:test",
            "productType": "fan",
            "colorScheme": ["white"],
            "preservedSubject": [],
            "forbiddenChanges": [],
            "logoText": "funme",
        }
        rl = ReferenceLock.model_validate(data)
        out = rl.model_dump(by_alias=True)
        assert out["imageUrl"] == "blob:test"
        assert out["logoText"] == "funme"
        assert out["productType"] == "fan"

    def test_missing_image_url_fails(self):
        with pytest.raises(ValidationError):
            ReferenceLock.model_validate({
                "productType": "fan",
                "colorScheme": [],
                "preservedSubject": [],
                "forbiddenChanges": [],
            })


# ============================================================
# 9 模块各自
# ============================================================

class TestProductDirection:
    def test_defaults(self):
        pd = ProductDirection.model_validate({})
        assert pd.scale_hint == ""
        assert pd.must_sharp is True
        assert pd.forbid_distortion is True

    def test_with_overrides(self):
        pd = ProductDirection.model_validate({
            "highlightFeature": "便携 / 静音",
            "scaleHint": "占据画面 60%",
            "customText": "强调静音特性",
        })
        assert pd.highlight_feature == "便携 / 静音"
        assert pd.custom_text == "强调静音特性"


class TestSubjectDirection:
    def test_has_person_required(self):
        with pytest.raises(ValidationError):
            SubjectDirection.model_validate({})

    def test_with_person(self):
        sd = SubjectDirection.model_validate({
            "hasPerson": True,
            "personType": "woman",
            "outfit": "dress",
        })
        assert sd.has_person is True
        assert sd.person_type == "woman"


class TestSceneDirection:
    def test_minimum(self):
        sd = SceneDirection.model_validate({"setting": "outdoor"})
        assert sd.setting == "outdoor"
        assert sd.scenery == []

    def test_invalid_setting(self):
        with pytest.raises(ValidationError):
            SceneDirection.model_validate({"setting": "spaceship"})


class TestCinematicDirection:
    def test_defaults(self):
        cd = CinematicDirection.model_validate({})
        assert cd.film_grain is False
        assert cd.shooting_style == ""


class TestCopyDirection:
    def test_enabled_false(self):
        cd = CopyDirection.model_validate({"enabled": False})
        assert cd.enabled is False


class TestAdvancedControl:
    def test_n_choices(self):
        ac = AdvancedControl.model_validate({"n": 4, "realism": "high"})
        assert ac.n == 4

    def test_n_invalid(self):
        with pytest.raises(ValidationError):
            AdvancedControl.model_validate({"n": 3, "realism": "high"})

    def test_with_reference_images(self):
        ac = AdvancedControl.model_validate({
            "n": 4,
            "realism": "high",
            "referenceImages": [
                {"url": "blob:a", "kind": "composition", "weight": 0.5},
            ],
        })
        assert len(ac.reference_images) == 1
        assert ac.reference_images[0].kind == "composition"


# ============================================================
# ModuleSelection 整体
# ============================================================

class TestModuleSelection:
    def test_full_roundtrip(self, selection_json):
        sel = ModuleSelection.model_validate(selection_json)
        assert sel.intent == "lifestyle"
        assert sel.product_direction.must_sharp is True
        assert sel.reference_lock.product_type == "handheld electric fan"
        assert sel.subject.has_person is True
        assert sel.scene.setting == "outdoor"
        assert sel.advanced.n == 4

        out = sel.model_dump(by_alias=True)
        # 校验 camelCase 字段名出口
        assert "productDirection" in out
        assert "referenceLock" in out
        assert "mustSharp" in out["productDirection"]
        assert "hasPerson" in out["subject"]


# ============================================================
# Compiler & API 响应
# ============================================================

class TestCompiledPrompt:
    def test_full(self, compiled_json):
        cp = CompiledPrompt.model_validate(compiled_json)
        assert cp.template_id == "lifestyle"
        assert cp.estimated_tokens == 180
        assert "advanced.backgroundBlur" in cp.dropped_fields


class TestGenerateResponse:
    def test_minimal(self, compiled_json):
        gr = GenerateResponse.model_validate({
            "requestId": "req-123",
            "mode": "generate",
            "compiled": compiled_json,
            "images": [{"url": "https://x/y.png", "seed": 42}],
            "costUsd": 1.04,
            "elapsedSeconds": 18.5,
        })
        assert gr.request_id == "req-123"
        assert gr.mode == "generate"
        assert gr.cost_usd == 1.04
        assert gr.images[0].seed == 42

        out = dump_camel(gr)
        assert out["requestId"] == "req-123"
        assert out["costUsd"] == 1.04
        assert out["elapsedSeconds"] == 18.5


class TestHistoryItem:
    def test_camel(self, selection_json, compiled_json):
        hi = HistoryItem.model_validate({
            "id": "h-1",
            "createdAt": "2026-05-23T00:00:00Z",
            "selection": selection_json,
            "compiled": compiled_json,
            "images": [{"url": "https://x/y.png", "seed": 1}],
            "costUsd": 1.04,
            "isFavorited": False,
        })
        assert hi.id == "h-1"
        assert hi.is_favorited is False
        out = dump_camel(hi)
        assert out["isFavorited"] is False
        assert out["createdAt"] == "2026-05-23T00:00:00Z"


class TestAnalyzeReferenceResponse:
    def test_camel(self):
        ar = AnalyzeReferenceResponse.model_validate({
            "referenceLock": {
                "imageUrl": "blob:test",
                "productType": "fan",
                "colorScheme": ["white"],
                "preservedSubject": [],
                "forbiddenChanges": [],
            },
            "confidence": 0.72,
        })
        assert ar.confidence == 0.72
        out = dump_camel(ar)
        assert "referenceLock" in out
        assert out["confidence"] == 0.72


class TestApiErrorEnvelope:
    def test_full(self):
        e = ApiErrorEnvelope.model_validate({
            "error": "bad_request",
            "message": "missing field",
            "requestId": "req-1",
            "detail": {"field": "intent"},
        })
        assert e.request_id == "req-1"
        out = dump_camel(e)
        assert out["requestId"] == "req-1"


class TestToggleFavoriteRequest:
    def test_simple(self):
        tf = ToggleFavoriteRequest.model_validate({"id": "h-1", "favorited": True})
        assert tf.favorited is True
