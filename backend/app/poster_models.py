"""Pydantic · 海报板块契约 · 镜像 frontend/lib/poster/types.ts

独立于 9 模块 ModuleSelection(见 decisions D13)。camelCase by alias,复用 _CamelModel。
任何字段变更先回前端 lib/poster/types.ts 提案(D1)。
"""
from __future__ import annotations

from typing import Literal

from pydantic import Field

from app.models import _CamelModel

PosterFormat = Literal["16:9", "9:16"]
PosterCorner = Literal["tl", "tr", "bl", "br"]


class PosterFeature(_CamelModel):
    title: str = ""
    sub: str = ""


class PosterSelection(_CamelModel):
    format: PosterFormat = "16:9"
    scene: str = ""
    with_person: bool = Field(default=False, alias="withPerson")
    headline: str = ""
    subheadline: str = ""
    badge: str = ""
    logo_enabled: bool = Field(default=False, alias="logoEnabled")
    logo_corner: PosterCorner = Field(default="tl", alias="logoCorner")
    features: list[PosterFeature] = Field(default_factory=list)


class PosterCompiled(_CamelModel):
    final_prompt: str = Field(alias="finalPrompt")
    estimated_tokens: int = Field(alias="estimatedTokens")


class PosterGeneratedImage(_CamelModel):
    url: str
    seed: int


class PosterGenerateRequestPayload(_CamelModel):
    """multipart 'payload' field 的 JSON 部分"""
    selection: PosterSelection


class PosterGenerateResponse(_CamelModel):
    request_id: str = Field(alias="requestId")
    compiled: PosterCompiled
    images: list[PosterGeneratedImage]
    cost_usd: float = Field(alias="costUsd")
    elapsed_seconds: float = Field(alias="elapsedSeconds")
