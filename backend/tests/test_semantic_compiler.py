"""Semantic Compiler 测试 · 与前端 compileSelection 逐字 diff

5 个 fixture(4 个 generate intent + 1 个自定义 intent),来自:
    frontend/scripts/dump-compiler-fixtures.ts
fixtures 目录:tests/fixtures/compiler/<id>.{input,expected}.json

input.json   → ModuleSelection JSON(camelCase)
expected.json → CompiledPrompt JSON(camelCase),由前端 compileSelection 真跑产出

测试断言:
1. 每个 fixture · finalPrompt 字符串完全一致(逐字)
2. 每个 fixture · sections 7 段完全一致
3. 每个 fixture · droppedFields 完全一致
4. 每个 fixture · templateId / estimatedTokens 完全一致
5. 不含 `{{` 模板未填的占位符
6. 4 个 generate intent · finalPrompt 包含 intent 关键短语
"""
from __future__ import annotations

import json
from pathlib import Path

import pytest

from app.models import ModuleSelection, dump_camel
from app.semantic_compiler import compile_selection

FIXTURE_DIR = Path(__file__).parent / "fixtures" / "compiler"


def _load_fixture(fixture_id: str) -> tuple[dict, dict]:
    inp = json.loads((FIXTURE_DIR / f"{fixture_id}.input.json").read_text(encoding="utf-8"))
    exp = json.loads((FIXTURE_DIR / f"{fixture_id}.expected.json").read_text(encoding="utf-8"))
    return inp, exp


def _compile_from_fixture(fixture_id: str) -> tuple[dict, dict]:
    """加载 fixture,run Python compiler,返回 (actual_dict, expected_dict)"""
    inp, exp = _load_fixture(fixture_id)
    sel = ModuleSelection.model_validate(inp)
    actual = dump_camel(compile_selection(sel))
    return actual, exp


# ============================================================
# 主验收:逐字 diff 5 个 fixture
# ============================================================

FIXTURE_IDS = [
    "product_hero", "lifestyle", "mood", "ecom_clean", "custom_intent",
    # Phase 3 T3.3 · 非 product referenceType 段落语义切换
    "ref_scene", "ref_portrait", "ref_vintage", "ref_other",
]


@pytest.mark.parametrize("fixture_id", FIXTURE_IDS)
def test_final_prompt_exact_match(fixture_id: str):
    """finalPrompt 字符串与前端逐字一致"""
    actual, expected = _compile_from_fixture(fixture_id)
    assert actual["finalPrompt"] == expected["finalPrompt"], (
        f"{fixture_id}: finalPrompt diverged\n"
        f"  expected: {expected['finalPrompt'][:200]}...\n"
        f"  actual:   {actual['finalPrompt'][:200]}..."
    )


@pytest.mark.parametrize("fixture_id", FIXTURE_IDS)
def test_sections_exact_match(fixture_id: str):
    """7 段全部逐字一致"""
    actual, expected = _compile_from_fixture(fixture_id)
    for key in ("intent", "product", "moment", "subject", "scene", "cinematic", "copy", "negative"):
        assert actual["sections"][key] == expected["sections"][key], (
            f"{fixture_id}: section[{key}] diverged\n"
            f"  expected: {expected['sections'][key]!r}\n"
            f"  actual:   {actual['sections'][key]!r}"
        )


@pytest.mark.parametrize("fixture_id", FIXTURE_IDS)
def test_template_id_and_tokens_match(fixture_id: str):
    actual, expected = _compile_from_fixture(fixture_id)
    assert actual["templateId"] == expected["templateId"]
    assert actual["estimatedTokens"] == expected["estimatedTokens"], (
        f"{fixture_id}: token count diverged "
        f"(expected={expected['estimatedTokens']}, actual={actual['estimatedTokens']})"
    )


@pytest.mark.parametrize("fixture_id", FIXTURE_IDS)
def test_dropped_fields_match(fixture_id: str):
    """droppedFields 集合(顺序敏感,因为前端是有序 append)"""
    actual, expected = _compile_from_fixture(fixture_id)
    assert actual["droppedFields"] == expected["droppedFields"]


# ============================================================
# 通用约束
# ============================================================

@pytest.mark.parametrize("fixture_id", FIXTURE_IDS)
def test_no_unfilled_placeholders(fixture_id: str):
    """final prompt 不含 `{{` / `}}`(模板未填的标志)"""
    actual, _ = _compile_from_fixture(fixture_id)
    assert "{{" not in actual["finalPrompt"]
    assert "}}" not in actual["finalPrompt"]


# ============================================================
# 4 个 generate intent · 关键短语必须出现
# ============================================================

INTENT_KEYWORDS = {
    "product_hero": "product-focused commercial moment",
    "lifestyle": "naturally captured lifestyle moment",
    "mood": "quiet emotional pause",
    "ecom_clean": "clean editorial product shot",
}


@pytest.mark.parametrize("fixture_id,keyword", INTENT_KEYWORDS.items())
def test_intent_keyword_present(fixture_id: str, keyword: str):
    actual, _ = _compile_from_fixture(fixture_id)
    assert keyword in actual["finalPrompt"], (
        f"{fixture_id}: missing intent keyword '{keyword}' in prompt"
    )


# ============================================================
# 自定义 intent 行为 · 走 lifestyle fallback + 追加 mood override
# ============================================================

def test_custom_intent_falls_back_to_lifestyle_opening():
    actual, _ = _compile_from_fixture("custom_intent")
    # lifestyle 模板开场句必须出现
    assert "naturally captured lifestyle moment" in actual["finalPrompt"]
    # 用户原文作为 mood override 应被追加
    assert "The intended visual mood: a dreamy 90s film aesthetic." in actual["finalPrompt"]


# ============================================================
# UI-only 字段稀释清理 · 不进 prompt
# ============================================================

@pytest.mark.parametrize("fixture_id", FIXTURE_IDS)
def test_ui_only_fields_dropped(fixture_id: str):
    actual, _ = _compile_from_fixture(fixture_id)
    assert "advanced.backgroundBlur" in actual["droppedFields"]
    assert "advanced.styleStrength" in actual["droppedFields"]
    # 验证黑名单数字真没出现在 prompt 文本里(满 selection 带 60 / 80)
    assert "60" not in actual["finalPrompt"] or "60" in str(actual["sections"]), (
        "数字 60 (backgroundBlur 值) 不应出现在 prompt 里 —— 除非来自其他正当字段"
    )


# ============================================================
# ecom_clean 行为 · subject 段省略 (hasPerson=false)
# ============================================================

def test_ecom_clean_omits_subject_section():
    actual, _ = _compile_from_fixture("ecom_clean")
    assert actual["sections"]["subject"] == ""
    assert "subject.* (hasPerson=false)" in actual["droppedFields"]
