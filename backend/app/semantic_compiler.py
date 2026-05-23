"""Semantic Compiler · 后端 Python 版

**契约样板:** `frontend/lib/compiler.ts::compileSelection`
**对齐要求:** 同一 ModuleSelection 输入,这里产出的 CompiledPrompt 必须与前端
            compileSelection 逐字一致(段顺序 / 措辞 / droppedFields 集合)。

任何改动必须先改 frontend/lib/compiler.ts 再同步过来。

v1a 阶段 4 个 generate intent:product_hero / lifestyle / mood / ecom_clean
v1b/v1c 4 个 edit intent(replace_background / restore / add_object / stylize)在 PRESET 集合里,
但 Compiler 走 lifestyle fallback —— v1a 期间 UI 不会暴露这些 intent。
"""
from __future__ import annotations

import re
from typing import Literal

from app.models import ModuleSelection, CompiledPrompt, CompiledSections
from app.presets import (
    FESTIVAL_PRESETS,
    POSITION_LABEL_MAP,
    REALISM_OPTIONS,
    SCENERY_TAG_PRESETS,
    SEASON_PRESETS,
)


# ============================================================
# Intent 表 · 对齐 compiler.ts 的 INTENT_OPENINGS / INTENT_PRODUCT_PERSISTENCE / INTENT_NEGATIVES
# ============================================================

GenerateIntentId = Literal["product_hero", "lifestyle", "mood", "ecom_clean"]

INTENT_OPENINGS: dict[str, str] = {
    "product_hero": (
        "A nearby photographer captures a product-focused commercial moment "
        "with crisp clarity."
    ),
    "lifestyle": (
        "The image feels like a naturally captured lifestyle moment, "
        "emotionally believable rather than staged."
    ),
    "mood": (
        "The photograph captures a quiet emotional pause with cinematic atmosphere "
        "and observational framing."
    ),
    "ecom_clean": (
        "A clean editorial product shot on a softly-lit minimalist background."
    ),
}

INTENT_PRODUCT_PERSISTENCE: dict[str, str] = {
    "product_hero": (
        "The product remains the visual hero of the frame, "
        "noticeably sharper and more detailed than the surrounding elements."
    ),
    "lifestyle": (
        "The product remains clean, realistic, and naturally integrated into the scene "
        "without overpowering the emotional atmosphere."
    ),
    "mood": (
        "The product remains naturally visible and emotionally integrated into the scene, "
        "never floating outside the moment."
    ),
    "ecom_clean": (
        "The product is centered, perfectly lit, and rendered with full structural clarity."
    ),
}

INTENT_NEGATIVES: dict[str, list[str]] = {
    "product_hero": [
        "Avoid plastic skin",
        "avoid beauty-filter aesthetics",
        "avoid hyper-symmetrical facial structure",
    ],
    "lifestyle": [],
    "mood": [
        "Avoid fashion-model stiffness",
        "avoid generated-looking anatomy",
        "avoid artificial cinematic exaggeration",
    ],
    "ecom_clean": [
        "Avoid distracting background elements",
        "avoid harsh shadows",
        "avoid color casts on the product",
    ],
}

# v1a 4 个 generate intent + v1b/v1c 4 个 edit intent(集合用于 isCustomIntent 判断)
PRESET_INTENT_IDS: set[str] = {
    "product_hero",
    "lifestyle",
    "mood",
    "ecom_clean",
    "replace_background",
    "restore",
    "add_object",
    "stylize",
}

GENERATE_INTENT_IDS: set[str] = {
    "product_hero",
    "lifestyle",
    "mood",
    "ecom_clean",
}


def _normalize_intent(intent: str) -> GenerateIntentId:
    """命中 generate 4 类 → 直接用;edit 4 类或自定义 → lifestyle fallback"""
    if intent in GENERATE_INTENT_IDS:
        return intent  # type: ignore[return-value]
    return "lifestyle"


# ============================================================
# 字段稀释清理 · 永不进 prompt(对齐 compiler.ts UI_ONLY_FIELDS)
# 注意:`advanced.n` 和 `aspect` 数字部分在 API 层就被消费,不会进 Compiler
# ============================================================

UI_ONLY_FIELDS: list[str] = [
    "advanced.backgroundBlur",
    "advanced.styleStrength",
]


# ============================================================
# 编译主入口
# ============================================================

def compile_selection(sel: ModuleSelection) -> CompiledPrompt:
    dropped_fields: list[str] = list(UI_ONLY_FIELDS)

    intent_id = _normalize_intent(sel.intent)
    is_custom_intent = sel.intent not in PRESET_INTENT_IDS

    # 自定义意图:lifestyle 底模板 + 把用户原文作为 mood override 追加
    base_opening = INTENT_OPENINGS[intent_id]
    if is_custom_intent:
        intent_section = f"{base_opening} The intended visual mood: {sel.intent}."
    else:
        intent_section = base_opening

    product_section = _build_product_section(sel, intent_id)
    moment_section = _build_moment_section(sel, intent_id)
    # subject 仅在 hasPerson=false 时省略;ecom_clean intent 不再强制丢弃
    subject_section = "" if not sel.subject.has_person else _build_subject_section(sel)
    scene_section = _build_scene_section(sel)
    cinematic_section = _build_cinematic_section(sel)
    copy_section = _build_copy_section(sel) if sel.copy.enabled else ""

    negs = INTENT_NEGATIVES[intent_id]
    negative_section = ", ".join(negs) + "." if negs else ""

    if not sel.subject.has_person:
        dropped_fields.append("subject.* (hasPerson=false)")

    paragraphs = [
        intent_section,
        product_section,
        moment_section,
        subject_section,
        scene_section,
        cinematic_section,
        copy_section,
        negative_section,
    ]
    paragraphs = [p for p in paragraphs if len(p) > 0]
    final_prompt = "\n\n".join(paragraphs)

    return CompiledPrompt(
        finalPrompt=final_prompt,
        templateId=sel.intent,
        estimatedTokens=estimate_tokens(final_prompt),
        sections=CompiledSections(
            intent=intent_section,
            product=product_section,
            moment=moment_section,
            subject=subject_section,
            scene=scene_section,
            cinematic=cinematic_section,
            copy=copy_section,
            negative=negative_section,
        ),
        droppedFields=dropped_fields,
    )


# ============================================================
# 各段构造(必须与 compiler.ts buildXxxSection 字字对齐)
# ============================================================

def _build_product_section(sel: ModuleSelection, intent_id: GenerateIntentId) -> str:
    rl = sel.reference_lock
    pd = sel.product_direction
    parts: list[str] = []

    product_noun = rl.product_type or "the product"
    colors = " and ".join(rl.color_scheme)

    if colors:
        parts.append(f"The featured product is a {colors} {product_noun}.")
    else:
        parts.append(f"The featured product is a {product_noun}.")

    if rl.preserved_subject:
        parts.append(
            f"It must keep these structural features: {', '.join(rl.preserved_subject)}."
        )

    if rl.logo_text:
        parts.append(
            f'The "{rl.logo_text}" wordmark must face the camera, sharp and undistorted.'
        )

    if rl.screen_text:
        parts.append(
            f'The product\'s display reads "{rl.screen_text}" in correct, non-mirrored orientation.'
        )

    if pd.highlight_feature:
        parts.append(f"Highlight: {pd.highlight_feature}.")

    if pd.usage_mode:
        parts.append(f"Usage context: {pd.usage_mode}.")

    # 通用自定义补充(可填产品/人物/其它)
    if pd.custom_text:
        parts.append(f"Additional direction: {pd.custom_text}.")

    # 产品占比 · 用户填了就用原文,否则走 intent 默认 persistence
    scale_hint = (pd.scale_hint or "").strip()
    if scale_hint:
        parts.append(f"Product presence: {scale_hint}.")
    else:
        parts.append(INTENT_PRODUCT_PERSISTENCE[intent_id])

    # 禁止变形(锁死)
    if rl.forbidden_changes:
        parts.append(
            f"The product must never appear as: {', '.join(rl.forbidden_changes)}."
        )

    return " ".join(parts)


def _build_moment_section(sel: ModuleSelection, _intent_id: GenerateIntentId) -> str:
    # moment 仅在 hasPerson=False 时省略(intent 不再强制丢弃)
    if not sel.subject.has_person:
        return ""
    if not sel.moment:
        return ""
    m = sel.moment.strip()
    # 首字母大写,末尾去重句号再加句号
    capped = m[0].upper() + m[1:]
    capped = re.sub(r"\.$", "", capped)
    return capped + "."


def _build_subject_section(sel: ModuleSelection) -> str:
    s = sel.subject
    parts: list[str] = []

    if s.person_type:
        parts.append(s.person_type)
    if s.outfit:
        parts.append(f"wearing {s.outfit}")
    if s.hand_gesture:
        parts.append(s.hand_gesture)
    if s.product_relation:
        parts.append(s.product_relation)

    if not parts:
        return ""
    sentence = ", ".join(parts)
    return sentence[0].upper() + sentence[1:] + "."


def _build_scene_section(sel: ModuleSelection) -> str:
    sc = sel.scene
    parts: list[str] = []

    # 主句:setting + scenery
    setting_phrase = "an indoor scene" if sc.setting == "indoor" else "an outdoor scene"
    scenery_phrases = [SCENERY_TAG_PRESETS[t] for t in sc.scenery if t in SCENERY_TAG_PRESETS]

    if scenery_phrases:
        parts.append(f"Set {', and '.join(scenery_phrases)}.")
    else:
        parts.append(f"Set in {setting_phrase}.")

    # 季节
    if sc.season:
        season_phrase = SEASON_PRESETS.get(sc.season)
        if season_phrase:
            parts.append(f"Captured {season_phrase}.")

    # 节日
    if sc.festival:
        fp = FESTIVAL_PRESETS.get(sc.festival)
        if fp:
            parts.append(f"{fp[0].upper()}{fp[1:]}.")

    # 自定义
    if sc.custom_text:
        parts.append(sc.custom_text)

    return " ".join(parts)


def _build_cinematic_section(sel: ModuleSelection) -> str:
    c = sel.cinematic
    parts: list[str] = []

    if c.lens:
        parts.append(f"Captured using {c.lens}")
    if c.lighting:
        parts.append(c.lighting)
    if c.depth_of_field:
        parts.append(c.depth_of_field)
    if c.film_grain:
        parts.append("subtle 35mm film grain texture")
    if c.shooting_style:
        parts.append(c.shooting_style)

    # 真实感 · 查 REALISM_OPTIONS,未匹配时把用户原文当 phrase
    realism_raw = (sel.advanced.realism or "").strip()
    realism_phrase = REALISM_OPTIONS.get(realism_raw)
    if realism_phrase is None:
        realism_phrase = (
            realism_raw if realism_raw
            else "authentic skin texture with subtle facial asymmetry"
        )
    parts.append(realism_phrase)

    return ", ".join(parts) + "."


def _build_copy_section(sel: ModuleSelection) -> str:
    c = sel.copy
    if not c.enabled or not c.text:
        return ""

    # 位置
    position_phrase = ""
    if c.position == "custom" and c.custom_position:
        position_phrase = f"positioned {c.custom_position}"
    elif c.position and c.position != "custom":
        label = POSITION_LABEL_MAP.get(c.position)
        if label:
            position_phrase = f"placed at the {label}"

    style_phrase = f" in a {c.style} style" if c.style else ""
    color_phrase = f" (color {c.color})" if c.color else ""
    position_suffix = f" {position_phrase}" if position_phrase else ""
    return f'Text overlay{style_phrase}: "{c.text}"{position_suffix}{color_phrase}.'


# ============================================================
# Token 估算 · words × 1.3,对齐前端 estimateTokens
# 注意:JS Math.round 是 round-half-to-positive-infinity,Python round 是 banker's.
# 用 int(x + 0.5) 模拟 JS Math.round。
# ============================================================

def estimate_tokens(text: str) -> int:
    stripped = text.strip()
    if not stripped:
        return 0
    words = [w for w in re.split(r"\s+", stripped) if w]
    return _js_math_round(len(words) * 1.3)


def _js_math_round(x: float) -> int:
    """与 JS Math.round 行为一致(0.5 向 +∞)"""
    if x >= 0:
        return int(x + 0.5)
    return -int(-x + 0.5)
