"""Audit log · 每次生成落一行 JSON,daily rotate,保留 90 天

字段:
    timestamp / request_id / mode / intent / n / model / size /
    cost_usd / elapsed_seconds / token_estimate / image_urls / batch_id /
    error?(失败时)
"""
from __future__ import annotations

import json
import logging
from logging.handlers import TimedRotatingFileHandler
from typing import Any

from app.config import settings

_LOGGER_NAME = "funme.audit"
_AUDIT_FILE = "generate_audit.log"

_logger: logging.Logger | None = None


def _build() -> logging.Logger:
    log = logging.getLogger(_LOGGER_NAME)
    log.setLevel(logging.INFO)
    log.propagate = False  # 不污染 root

    log_path = settings.log_path / _AUDIT_FILE
    handler = TimedRotatingFileHandler(
        filename=str(log_path),
        when="midnight",
        backupCount=90,  # 保留 90 天
        encoding="utf-8",
    )
    # 仅写 message(message 本身就是 JSON)
    handler.setFormatter(logging.Formatter("%(message)s"))
    # 防重复 attach
    if not any(isinstance(h, TimedRotatingFileHandler) for h in log.handlers):
        log.addHandler(handler)
    return log


def get_audit_logger() -> logging.Logger:
    global _logger
    if _logger is None:
        _logger = _build()
    return _logger


def log_event(payload: dict[str, Any]) -> None:
    """落一行 JSON"""
    get_audit_logger().info(json.dumps(payload, ensure_ascii=False, default=str))
