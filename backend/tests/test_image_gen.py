"""image_gen 路由单测 · mock litellm,不烧 API · T3.2

核心验证(参考图 bytes 真传):
- reference_images 非空 → 调 litellm.image_edit,且 image 参数是参考图 tuple 列表
- reference_images 为空 → 回退 litellm.image_generation
- b64_json → bytes 解码正确,cost 取自 _hidden_params

真出图验证见 scripts/smoke_test_image.py + 浏览器点生成。
"""
from __future__ import annotations

import base64
from types import SimpleNamespace

import pytest

from app import image_gen
from app.image_gen import generate_one

_FAKE_PNG = b"\x89PNG\r\n_fake_image_bytes_"


def _fake_image_response():
    b64 = base64.b64encode(_FAKE_PNG).decode("ascii")
    item = SimpleNamespace(b64_json=b64)
    resp = SimpleNamespace(data=[item])
    # generate_one 用 getattr(resp, "_hidden_params", {})
    object.__setattr__(resp, "_hidden_params", {"response_cost": 0.042})
    return resp


@pytest.fixture
def spy_litellm(monkeypatch):
    """替换 image_edit / image_generation,记录被调用的函数名 + kwargs"""
    calls: dict[str, dict] = {}

    def _edit(**kwargs):
        calls["edit"] = kwargs
        return _fake_image_response()

    def _gen(**kwargs):
        calls["gen"] = kwargs
        return _fake_image_response()

    monkeypatch.setattr(image_gen.litellm, "image_edit", _edit)
    monkeypatch.setattr(image_gen.litellm, "image_generation", _gen)
    return calls


def test_with_reference_routes_to_image_edit(spy_litellm):
    refs = [("reference.png", b"rawbytes", "image/png")]
    # 钉死 gpt-image-1:该模型接受 input_fidelity,验证透传
    raw, cost = generate_one(
        "a prompt", model="gpt-image-1", reference_images=refs,
        quality="medium", size="1024x1024",
    )

    assert "edit" in spy_litellm and "gen" not in spy_litellm
    # 单图 → 单个 file-like(BytesIO),litellm image_edit 要求有 .read();.name 供推断格式
    img_arg = spy_litellm["edit"]["image"]
    assert hasattr(img_arg, "read"), "image 必须是 file-like,不能是 tuple(否则 litellm 报 no attribute read)"
    assert img_arg.name == "reference.png"
    img_arg.seek(0)
    assert img_arg.read() == b"rawbytes"
    assert spy_litellm["edit"]["prompt"] == "a prompt"
    assert spy_litellm["edit"]["quality"] == "medium"
    # input_fidelity 默认 high(保住 logo/人脸的关键),gpt-image-1 必须透传给 image_edit
    assert spy_litellm["edit"]["input_fidelity"] == "high"
    assert raw == _FAKE_PNG
    assert cost == 0.042


def test_gpt_image_2_omits_input_fidelity(spy_litellm):
    # gpt-image-2 自动 high fidelity,API 不接受 input_fidelity → 不能透传(传了会报错)
    refs = [("reference.png", b"rawbytes", "image/png")]
    generate_one("a prompt", model="gpt-image-2", reference_images=refs)

    assert "edit" in spy_litellm
    assert "input_fidelity" not in spy_litellm["edit"], \
        "gpt-image-2 不接受 input_fidelity,传了 OpenAI 会报错"
    assert spy_litellm["edit"]["model"] == "gpt-image-2"


def test_multiple_references_pass_as_list(spy_litellm):
    refs = [
        ("main.png", b"main", "image/png"),
        ("extra.jpg", b"extra", "image/jpeg"),
    ]
    generate_one("p", reference_images=refs)

    img_arg = spy_litellm["edit"]["image"]
    # 多图 → list[file-like],按顺序保留
    assert isinstance(img_arg, list) and len(img_arg) == 2
    assert [f.name for f in img_arg] == ["main.png", "extra.jpg"]
    for f, (_n, data, _m) in zip(img_arg, refs):
        f.seek(0)
        assert f.read() == data


def test_without_reference_falls_back_to_generation(spy_litellm):
    raw, cost = generate_one("a prompt", reference_images=None)

    assert "gen" in spy_litellm and "edit" not in spy_litellm
    assert spy_litellm["gen"]["prompt"] == "a prompt"
    assert raw == _FAKE_PNG
    assert cost == 0.042


def test_empty_reference_list_falls_back_to_generation(spy_litellm):
    # 空列表 = 无参考图,走 text-to-image
    generate_one("p", reference_images=[])
    assert "gen" in spy_litellm and "edit" not in spy_litellm
