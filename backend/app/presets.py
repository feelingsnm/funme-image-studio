"""Preset 数据 · 从 frontend/lib/presets/*.ts 1:1 移植

只搬 Compiler 编译时引用的字段(phraseEn / labelZh / id),UI 字段(emoji 等)不搬。
任何改动必须先改前端 preset 再同步过来,不允许反向。

对齐表:
    frontend/lib/presets/scenes.ts    → SEASON_PRESETS / SCENERY_TAG_PRESETS / FESTIVAL_PRESETS
    frontend/lib/presets/copy.ts      → POSITION_LABEL_MAP
    frontend/lib/presets/advanced.ts  → REALISM_OPTIONS
"""
from __future__ import annotations

from typing import TypedDict


# ============================================================
# Season(SEASON_PRESETS)· id → phraseEn
# ============================================================

SEASON_PRESETS: dict[str, str] = {
    "spring": "on a fresh spring afternoon",
    "summer": "in the heat of summer",
    "autumn": "on a crisp autumn afternoon",
    "winter": "during a cold winter day",
}


# ============================================================
# SceneryTag(SCENERY_TAG_PRESETS)· id → phraseEn
# 顺序必须跟前端一致(虽然 dict 在 3.7+ 保插入顺序)
# ============================================================

SCENERY_TAG_PRESETS: dict[str, str] = {
    # 户外
    "street": "on a busy city street",
    "beach": "by the seaside with soft sand",
    "park": "in a leafy urban park",
    "rooftop": "on a city rooftop with skyline backdrop",
    "party": "at a lively outdoor gathering",
    # 室内
    "cafe": "inside a cozy café with warm lighting",
    "studio": "in a clean photo studio",
    "bedroom": "in a softly-lit bedroom",
    "kitchen": "in a bright modern kitchen",
    "office": "in a modern minimalist workspace",
    "mall": "inside a bright modern shopping mall",
    "subway": "inside a subway station with moving crowd",
}


# ============================================================
# Festival(FESTIVAL_PRESETS)· id → phraseEn
# ============================================================

FESTIVAL_PRESETS: dict[str, str] = {
    "lunar_new_year": "during the Lunar New Year with red lanterns and festive decor",
    "valentine": "during Valentine's Day with rose-tinted romantic atmosphere",
    "summer_festival": "at a vibrant summer music festival with stage lights",
    "halloween": "during Halloween night with carved pumpkins and warm orange glow",
    "thanksgiving": "during a Thanksgiving gathering with golden autumn warmth",
    "christmas": "during Christmas with string lights and snowy decor",
    "new_year": "during a New Year's Eve countdown with confetti and city lights",
}


# ============================================================
# Text position label(POSITION_LABEL_MAP)
# 给 Compiler 拼"placed at the {label}"句用
# ============================================================

POSITION_LABEL_MAP: dict[str, str] = {
    "tl": "top-left",
    "tr": "top-right",
    "bl": "bottom-left",
    "br": "bottom-right",
    "center": "centered",
    "top_center": "top center",
    "bottom_center": "bottom center",
}


# ============================================================
# Realism(REALISM_OPTIONS)· id → phraseEn
# 当 advanced.realism 命中 preset id → 用 phraseEn;否则把用户原文当 phrase
# ============================================================

REALISM_OPTIONS: dict[str, str] = {
    "standard": "authentic skin texture with subtle facial asymmetry",
    "enhanced": (
        "authentic skin texture with visible pores, "
        "tiny imperfections and natural sweat sheen"
    ),
    "raw": (
        "raw unretouched skin with visible texture, "
        "no smoothing, natural blemishes preserved"
    ),
    "editorial": (
        "editorial-magazine grade skin with light retouching, "
        "subtle highlights, polished but believable"
    ),
    "film": (
        "vintage film-stock skin tone with warm grain, "
        "soft halation and analog imperfections"
    ),
    "documentary": (
        "documentary-photo realism with strong skin texture, "
        "pores, fine lines and natural lighting flaws"
    ),
}
