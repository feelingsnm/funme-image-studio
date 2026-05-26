"""image_critic 单测 · mock 掉 litellm.completion,不烧 API · T3b.0.1

覆盖:
- JSON → Critique 字段映射(scores / issues / fix_instruction)
- passed 判据:4 维全 ≥ 阈值 → True;任一 < 阈值 → False
- scores 越界 → clamp [0,1];缺失维度 → 0.0;scores 非 dict → 全 0
- 解析失败 / 调用异常 → 退化为 passed=False + 通用修正提示,不抛
- constraints(preservedSubject / forbiddenChanges)注入评判 prompt
- min_score 属性

注:image_critic 当前无业务调用者,作为独立的 vision 评判器零件保留备用
    (原 Phase 3b agentic 闭环 + 对比脚本 smoke_model_compare 均已清理,见 git 历史)。
"""
from __future__ import annotations

import json
from types import SimpleNamespace

import pytest

from app import image_critic
from app.image_critic import Critique, critique_image


def _fake_completion(payload: object):
    """构造 litellm.completion 返回壳:resp.choices[0].message.content = JSON 字符串"""
    content = payload if isinstance(payload, str) else json.dumps(payload)
    message = SimpleNamespace(content=content)
    choice = SimpleNamespace(message=message)
    return SimpleNamespace(choices=[choice])


@pytest.fixture
def patch_completion(monkeypatch):
    """返回 (set_payload, get_calls):set_payload 设定下一次返回;get_calls 取捕获的 kwargs"""
    calls: list[dict] = []

    def _set(payload: object):
        def _fake(*a, **k):
            calls.append(k)
            return _fake_completion(payload)

        monkeypatch.setattr(image_critic.litellm, "completion", _fake)

    return _set, calls


_ALL_GOOD = {
    "scores": {"logo": 0.95, "geometry": 0.9, "prompt_adherence": 0.85, "duplicates": 1.0},
    "issues": [],
    "fix_instruction": "",
}


# ============================================================
# 字段映射 + passed 判据
# ============================================================

def test_all_high_scores_pass(patch_completion):
    set_payload, _ = patch_completion
    set_payload(_ALL_GOOD)
    c = critique_image(b"gen", b"ref", "a fan on a desk")

    assert isinstance(c, Critique)
    assert c.passed is True
    assert c.issues == []
    assert c.fix_instruction == ""
    assert c.scores == {
        "logo": 0.95,
        "geometry": 0.9,
        "prompt_adherence": 0.85,
        "duplicates": 1.0,
    }


def test_low_logo_score_fails(patch_completion):
    set_payload, _ = patch_completion
    set_payload({
        "scores": {"logo": 0.3, "geometry": 0.9, "prompt_adherence": 0.9, "duplicates": 1.0},
        "issues": ["logo text is mirrored and garbled"],
        "fix_instruction": "Keep the funme logo upright and identical to the reference.",
    })
    c = critique_image(b"gen", b"ref", "prompt")

    assert c.passed is False
    assert c.issues == ["logo text is mirrored and garbled"]
    assert c.fix_instruction.startswith("Keep the funme logo")


def test_duplicate_product_fails(patch_completion):
    set_payload, _ = patch_completion
    set_payload({
        "scores": {"logo": 0.9, "geometry": 0.9, "prompt_adherence": 0.9, "duplicates": 0.2},
        "issues": ["two fans visible"],
        "fix_instruction": "Show exactly one fan.",
    })
    c = critique_image(b"gen", b"ref", "prompt")
    assert c.passed is False


def test_threshold_boundary_inclusive(patch_completion):
    """恰好等于阈值应算通过(>=)。"""
    set_payload, _ = patch_completion
    set_payload({
        "scores": {"logo": 0.7, "geometry": 0.7, "prompt_adherence": 0.7, "duplicates": 0.7},
        "issues": [],
        "fix_instruction": "",
    })
    c = critique_image(b"gen", b"ref", "prompt")  # 默认 threshold=0.7
    assert c.passed is True


def test_custom_threshold(patch_completion):
    set_payload, _ = patch_completion
    set_payload(_ALL_GOOD)  # 最低 0.85
    assert critique_image(b"g", b"r", "p", threshold=0.9).passed is False
    set_payload(_ALL_GOOD)
    assert critique_image(b"g", b"r", "p", threshold=0.8).passed is True


# ============================================================
# 收敛 / 兜底
# ============================================================

def test_scores_clamped_and_filled(patch_completion):
    set_payload, _ = patch_completion
    set_payload({
        "scores": {"logo": 1.8, "geometry": -0.5},  # 越界 + 缺 2 个维度
        "issues": [],
        "fix_instruction": "",
    })
    c = critique_image(b"g", b"r", "p")
    assert c.scores == {
        "logo": 1.0,        # clamp 上界
        "geometry": 0.0,    # clamp 下界
        "prompt_adherence": 0.0,  # 缺失 → 0
        "duplicates": 0.0,        # 缺失 → 0
    }
    assert c.passed is False


def test_scores_not_dict_all_zero(patch_completion):
    set_payload, _ = patch_completion
    set_payload({"scores": "broken", "issues": [], "fix_instruction": ""})
    c = critique_image(b"g", b"r", "p")
    assert c.scores == {k: 0.0 for k in image_critic._SCORE_KEYS}
    assert c.passed is False


def test_non_json_degrades_gracefully(patch_completion):
    set_payload, _ = patch_completion
    set_payload("sorry, I cannot judge this")  # 非 JSON
    c = critique_image(b"g", b"r", "p")
    assert c.passed is False
    assert c.fix_instruction  # 兜底给了通用修正提示,闭环还能继续
    assert any("unavailable" in i for i in c.issues)


def test_json_array_degrades_gracefully(patch_completion):
    set_payload, _ = patch_completion
    set_payload("[1, 2, 3]")  # 合法 JSON 但非 object
    c = critique_image(b"g", b"r", "p")
    assert c.passed is False
    assert c.scores == {k: 0.0 for k in image_critic._SCORE_KEYS}


def test_vision_call_error_degrades(monkeypatch):
    def _boom(*a, **k):
        raise RuntimeError("network down")

    monkeypatch.setattr(image_critic.litellm, "completion", _boom)
    c = critique_image(b"g", b"r", "p")
    assert c.passed is False
    assert c.fix_instruction
    assert any("network down" in i for i in c.issues)


# ============================================================
# constraints 注入 + 两图顺序
# ============================================================

def test_constraints_injected_into_prompt(patch_completion):
    set_payload, calls = patch_completion
    set_payload(_ALL_GOOD)
    critique_image(
        b"g", b"r", "PROMPT_BODY",
        constraints={
            "referenceType": "product",
            "preservedSubject": ["funme logo", "3-blade head"],
            "forbiddenChanges": ["no warped logo"],
        },
    )
    user_content = calls[0]["messages"][1]["content"]
    text = user_content[0]["text"]
    assert "PROMPT_BODY" in text
    assert "funme logo" in text
    assert "no warped logo" in text
    assert "product" in text
    # 两张图都喂了,顺序 = 生成图(Image 1)在前、产品图(Image 2)在后
    image_parts = [p for p in user_content if p["type"] == "image_url"]
    assert len(image_parts) == 2


def test_min_score_property():
    c = Critique(passed=False, issues=[], fix_instruction="",
                 scores={"logo": 0.4, "geometry": 0.9, "prompt_adherence": 0.8, "duplicates": 1.0})
    assert c.min_score == 0.4
    assert Critique(passed=False, issues=[], fix_instruction="", scores={}).min_score == 0.0
