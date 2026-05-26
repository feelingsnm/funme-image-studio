"""poster_compiler 镜像测试 · 不烧 API

验证 compile_poster 输出与前端 lib/poster/compiler.ts 措辞逐字一致。
改前端 compiler.ts 后必须同步这里 + 本测试守门。
"""
from __future__ import annotations

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app.poster_compiler import compile_poster
from app.poster_models import PosterFeature, PosterSelection


def _sel(**kw) -> PosterSelection:
    base = dict(
        format="16:9", scene="", with_person=False, headline="", subheadline="",
        badge="", logo_enabled=False, logo_corner="tl", features=[],
    )
    base.update(kw)
    return PosterSelection.model_validate(base)


def test_minimal_horizontal():
    c = compile_poster(_sel())
    assert c.final_prompt == (
        "Design a horizontal advertising poster for the product shown. "
        "Keep the product EXACTLY as shown — same shape, logo and any on-device display must stay sharp and unchanged. "
        "Commercial poster layout, crisp legible typography, high contrast."
    )
    assert c.estimated_tokens > 0


def test_vertical_layout_word():
    c = compile_poster(_sel(format="9:16"))
    assert c.final_prompt.startswith("Design a vertical advertising poster for the product shown.")


def test_full_poster():
    c = compile_poster(_sel(
        scene="a sunny beach", with_person=True, headline="POWERFUL WIND.",
        subheadline="Stay Cool.", badge="COACHELLA READY",
        logo_enabled=True, logo_corner="tr",
        features=[
            PosterFeature(title="POWERFUL AIRFLOW", sub="Oversized blades"),
            PosterFeature(title="4 SPEEDS", sub=""),
        ],
    ))
    p = c.final_prompt
    assert "A model holds the product naturally in the scene." in p
    assert "Background: a sunny beach." in p
    assert 'Bold headline text: "POWERFUL WIND.".' in p
    assert 'A script-style subtitle: "Stay Cool.".' in p
    assert (
        'A row of clean, consistent minimal line icons — each auto-matched to its label: '
        '"POWERFUL AIRFLOW" (Oversized blades), "4 SPEEDS".'
    ) in p
    assert 'A round stamp badge reading "COACHELLA READY".' in p
    assert (
        "Composite the provided brand logo at the top-right corner — "
        "blend its colors and lighting to match the poster, but keep its text and shape clearly recognizable."
    ) in p


def test_empty_features_skipped():
    c = compile_poster(_sel(features=[PosterFeature(title="", sub="x")]))
    assert "minimal line icons" not in c.final_prompt


def test_logo_disabled_not_in_prompt():
    c = compile_poster(_sel(logo_enabled=False))
    assert "brand logo" not in c.final_prompt
