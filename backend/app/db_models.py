"""ORM 模型 · v1a 只有 GenerationRecord 一张表

字段与 frontend HistoryItem(types.ts)对齐,但落库用 snake_case + JSON 列存复杂结构。
跨阶段不破坏 schema:
- v1a:reference_image_url / parent_image_id 预留(generate 模式不填)
- v1b/v1c:edit 模式开始填 parent_image_id(细改树根)
- v2:加 team_id / brand_id 列(nullable,旧行兼容)
- v3:切 Postgres,JSON 列变 JSONB
"""
from __future__ import annotations

from datetime import datetime, timezone

from sqlalchemy import JSON, Boolean, DateTime, Float, String
from sqlalchemy.orm import Mapped, mapped_column

from app.db import Base


def _now_utc() -> datetime:
    return datetime.now(timezone.utc)


class GenerationRecord(Base):
    """一次 generate / edit 调用的完整产出"""
    __tablename__ = "generation_record"

    # 主键 · UUID 字符串(前端用得上)
    id: Mapped[str] = mapped_column(String(64), primary_key=True)

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=_now_utc, nullable=False, index=True
    )

    # === 输入快照(JSON,可重放) ===
    selection_json: Mapped[dict] = mapped_column(JSON, nullable=False)
    compiled_json: Mapped[dict] = mapped_column(JSON, nullable=False)

    # === 输出 ===
    # 每张:{url, thumbUrl?, seed}
    images_json: Mapped[list] = mapped_column(JSON, nullable=False, default=list)

    # === 元信息 ===
    cost_usd: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    elapsed_seconds: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    model: Mapped[str] = mapped_column(String(64), nullable=False)
    is_favorited: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False, index=True
    )

    # === v1b/v1c 预留 ===
    reference_image_url: Mapped[str | None] = mapped_column(String(512), nullable=True)
    parent_image_id: Mapped[str | None] = mapped_column(String(64), nullable=True, index=True)
    mode: Mapped[str] = mapped_column(String(16), nullable=False, default="generate")
    # 海报板块(D13)· 区分 generate / poster;列名 type,属性 record_type(避开 builtin)
    record_type: Mapped[str] = mapped_column(
        "type", String(16), nullable=False, default="generate", index=True
    )

    def __repr__(self) -> str:
        return (
            f"<GenerationRecord id={self.id[:8]} mode={self.mode} "
            f"n_images={len(self.images_json)} cost=${self.cost_usd:.4f}>"
        )
