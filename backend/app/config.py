"""配置 · 从 .env 读环境变量,Pydantic Settings 校验

用法:
    from app.config import settings
    settings.openai_api_key
"""
from __future__ import annotations

from functools import lru_cache
from pathlib import Path

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


_BACKEND_ROOT = Path(__file__).resolve().parent.parent


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=str(_BACKEND_ROOT / ".env"),
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    openai_api_key: str = Field(default="", description="litellm 透传给 OpenAI")
    database_url: str = Field(default="sqlite:///./funme.db")
    cors_origins: str = Field(default="http://localhost:3001")
    log_level: str = Field(default="INFO")

    # 2026-05-25 起默认 gpt-image-2:产品/logo 保真一步跨过 gpt-image-1 天花板
    # (logo 0.0→1.0,见 docs/PHASE3C_MODEL_UPGRADE.md)。
    image_model: str = Field(default="gpt-image-2")
    vision_model: str = Field(default="gpt-4o")
    image_quality: str = Field(
        default="medium", description="出图质量 · auto / low / medium / high"
    )
    image_input_fidelity: str = Field(
        default="high",
        description="edit 输入保真度 · low / high · 仅 gpt-image-1/mini 接受;"
                    "gpt-image-2/1.5 自动 high fidelity 忽略此值",
    )
    image_timeout_seconds: float = Field(
        default=180.0,
        description="单张图 API 调用超时(秒)· gpt-image-2 高保真较慢(60-90s/张),"
                    "n 张并行更慢,故从旧 90s 放宽到 180s,避免整批超时失败",
    )
    image_max_concurrency: int = Field(
        default=4,
        description="同时在飞的图像请求上限 · 全并发(如 n=8)会让 OpenAI 掐连接且每张更慢,"
                    "限并发更稳。n 超过此值时分批跑",
    )
    image_max_retries: int = Field(
        default=2,
        description="单张图瞬时错误(连接掉线/超时/5xx)自动重试次数 · 不重试审核/4xx 永久错误",
    )

    output_dir: str = Field(default="./output")
    log_dir: str = Field(default="./logs")

    @property
    def cors_origins_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]

    @property
    def output_path(self) -> Path:
        p = (_BACKEND_ROOT / self.output_dir).resolve()
        p.mkdir(parents=True, exist_ok=True)
        return p

    @property
    def log_path(self) -> Path:
        p = (_BACKEND_ROOT / self.log_dir).resolve()
        p.mkdir(parents=True, exist_ok=True)
        return p


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
