"""generate router · 内容审核错误识别单测

背景:上传敏感/成人内容参考图时,OpenAI 安全系统拒绝(moderation_blocked),
litellm 透传成 BadRequestError。后端要识别这种「非程序错误」,给用户清晰提示
而非笼统的 502。本测试用真实 audit log 里的报错串守门。
"""
from __future__ import annotations

from app.routers.generate import _is_moderation_error, _is_timeout_error

# 来自真实 generate_audit.log 的 OpenAI 审核拦截报错(节选)
_REAL_MODERATION_ERR = (
    "BadRequestError: litellm.BadRequestError: OpenAIException - "
    '{"error": {"message": "Your request was rejected by the safety system. '
    "If you believe this is an error, contact us at help.openai.com and include "
    'the request ID req_xxx. safety_violations=[sexual].", '
    '"type": "image_generation_user_error", "code": "moderation_blocked"}}'
)


def test_detects_real_moderation_error():
    assert _is_moderation_error(_REAL_MODERATION_ERR) is True


def test_detects_each_marker():
    assert _is_moderation_error("... code: MODERATION_BLOCKED ...")  # 大小写无关
    assert _is_moderation_error("rejected by the safety system")
    assert _is_moderation_error("safety_violations=[sexual]")


def test_ignores_non_moderation_errors():
    assert _is_moderation_error("InternalServerError: 'tuple' object has no attribute 'read'") is False
    assert _is_moderation_error("ReadTimeout: request timed out after 90s") is False
    assert _is_moderation_error("") is False


# 来自真实 generate_audit.log 的超时报错
_REAL_TIMEOUT_ERR = (
    "Timeout: litellm.Timeout: Timeout Error: OpenAIException - "
    "litellm.Timeout: Connection timed out after 90.0 seconds."
)


def test_detects_timeout_error():
    assert _is_timeout_error(_REAL_TIMEOUT_ERR) is True
    assert _is_timeout_error("litellm.Timeout: Connection timed out") is True


def test_timeout_not_confused_with_moderation():
    # 超时不应被当成审核拦截,反之亦然
    assert _is_moderation_error(_REAL_TIMEOUT_ERR) is False
    assert _is_timeout_error(_REAL_MODERATION_ERR) is False
