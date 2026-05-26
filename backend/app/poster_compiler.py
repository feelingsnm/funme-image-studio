"""海报 Prompt Compiler · 逐字镜像 frontend/lib/poster/compiler.ts

规则同项目 compiler 工作流:前端是真理来源,这里逐字镜像措辞。
改动顺序:先改前端 compiler.ts → 再同步这里 → diff 守门。
"""
from __future__ import annotations

from app.poster_models import PosterCompiled, PosterSelection

_CORNER_LABEL = {"tl": "top-left", "tr": "top-right", "bl": "bottom-left", "br": "bottom-right"}


def estimate_poster_tokens(text: str) -> int:
    """估算 token · 与前端同口径(词数 × 1.33,round half up)"""
    words = len([w for w in text.strip().split() if w])
    return int(words * 1.33 + 0.5)


def compile_poster(sel: PosterSelection) -> PosterCompiled:
    layout = "horizontal" if sel.format == "16:9" else "vertical"
    parts: list[str] = []

    parts.append(f"Design a {layout} advertising poster for the product shown.")
    parts.append(
        "Keep the product EXACTLY as shown — same shape, logo and any on-device display must stay sharp and unchanged."
    )
    if sel.with_person:
        parts.append("A model holds the product naturally in the scene.")
    if sel.scene.strip():
        parts.append(f"Background: {sel.scene.strip()}.")
    if sel.headline.strip():
        parts.append(f'Bold headline text: "{sel.headline.strip()}".')
    if sel.subheadline.strip():
        parts.append(f'A script-style subtitle: "{sel.subheadline.strip()}".')

    feats = [f for f in sel.features if f.title.strip()]
    if feats:
        items = [
            f'"{f.title.strip()}" ({f.sub.strip()})' if f.sub.strip() else f'"{f.title.strip()}"'
            for f in feats
        ]
        parts.append(
            f"A row of clean, consistent minimal line icons — each auto-matched to its label: {', '.join(items)}."
        )
    if sel.badge.strip():
        parts.append(f'A round stamp badge reading "{sel.badge.strip()}".')

    if sel.logo_enabled:
        parts.append(
            f"Composite the provided brand logo at the {_CORNER_LABEL[sel.logo_corner]} corner — "
            "blend its colors and lighting to match the poster, but keep its text and shape clearly recognizable."
        )

    parts.append("Commercial poster layout, crisp legible typography, high contrast.")

    final_prompt = " ".join(parts)
    return PosterCompiled(finalPrompt=final_prompt, estimatedTokens=estimate_poster_tokens(final_prompt))
