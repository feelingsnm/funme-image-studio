"""图像评判 · 复刻 ChatGPT agentic 闭环里的「GPT-4o 评判」环节 · T3b.0.1

为什么需要它:
    gpt-image-1 单次 edit 会「重画」产品 → logo / LCD 文字必崩(见 docs/PHASE3_VERIFICATION.md)。
    ChatGPT web 端强,不是模型不同(同一个 gpt-image-1),而是它在模型外包了一层
    agentic 闭环:生成草图 → 4o 看图评判 → 输出修正指令 → image 再调整 → 再评判 …收敛。
    本模块就是闭环里的「评判」零件,smoke_iterative(T3b.0.2)把它和 generate_one 串起来。

链路(复用 reference_analyzer 的 vision 范式):
    生成图 bytes + 原产品图 bytes + final_prompt + 关键约束
    → 两图各 base64 → litellm.completion(vision_model)
    → 结构化 JSON(4 维打分 + issues + fix_instruction)→ Critique

健壮性(关键):
    评判是闭环里的一环,一旦抛异常整条链就断。所以 JSON 解析失败 / 调用异常
    一律退化为「不通过 + 通用修正提示」,绝不向上抛。
"""
from __future__ import annotations

import base64
import json
import logging
from dataclasses import dataclass, field
from typing import Any

import litellm

from app.config import settings

logger = logging.getLogger("funme.image_critic")

# 评判通过阈值:4 个维度都要 ≥ 此分(0-1)才算 passed。
# logo / duplicates 是「致命维度」(这个闭环存在的理由),低于阈值即不通过、
# 也不会在 smoke 脚本里被选为「最佳版」。
PASS_THRESHOLD = 0.7

# 与评判 prompt 里硬性列出的 4 个维度一一对应(高分恒为好)
_SCORE_KEYS = ("logo", "geometry", "prompt_adherence", "duplicates")


@dataclass
class Critique:
    """一次评判的结构化结果。"""

    passed: bool
    issues: list[str]
    fix_instruction: str
    scores: dict[str, float] = field(default_factory=dict)

    @property
    def min_score(self) -> float:
        """最低维度分 · smoke 脚本据此选「历史最佳版」(非最后一版)。"""
        return min(self.scores.values()) if self.scores else 0.0


# 评判指令 · 英文(token 省 + 与 compiler/参考分析输出语言一致)
_SYSTEM_PROMPT = """\
You are a strict visual QA judge inside an AI image-generation loop, mimicking how \
ChatGPT critiques its own gpt-image-1 output before re-editing. You receive TWO images:
- Image 1: the GENERATED image to judge.
- Image 2: the REFERENCE product (ground truth for logo / text / geometry).

Judge ONLY what you can actually see. Score each dimension from 0.0 to 1.0 \
(1.0 = perfect; higher is ALWAYS better):
- logo: the product's logo and any printed / screen text in Image 1 match the \
reference exactly — not mirrored, not garbled, not invented. 1.0 = identical.
- geometry: the product's shape, proportions and parts are complete and undistorted \
versus the reference. 1.0 = no warping.
- prompt_adherence: Image 1 follows the generation prompt (subject, action, scene, \
mood). 1.0 = fully matches the prompt.
- duplicates: there is exactly ONE instance of the product, with no cloned or extra \
copies. 1.0 = single product; lower = duplicated or extra products.

Return ONLY a raw JSON object (no markdown fences, no prose) with these keys:
- scores: object with numeric keys logo, geometry, prompt_adherence, duplicates (each 0.0-1.0)
- issues: array of short English phrases naming concrete problems you see (empty array if none)
- fix_instruction: ONE concise English imperative sentence telling the image editor how \
to fix the worst problems on the next pass; focus on preserving the reference product's \
logo / text / geometry and removing duplicate products. Return an empty string if the \
image is already good.

Be harsh on logo / text errors and duplicated products — those are the failures this \
loop exists to catch.\
"""


def _data_uri(raw: bytes, mime: str) -> str:
    return f"data:{mime};base64,{base64.b64encode(raw).decode('ascii')}"


def _build_user_content(
    prompt: str,
    gen_uri: str,
    ref_uri: str,
    constraints: dict[str, Any] | None,
) -> list[dict[str, Any]]:
    """user message:文字(prompt + 约束)+ 生成图 + 产品图(顺序即 Image 1 / Image 2)。"""
    lines = [
        "Judge Image 1 (generated) against Image 2 (reference product).",
        "",
        f"Generation prompt:\n{prompt}",
    ]
    if constraints:
        rtype = constraints.get("referenceType")
        preserved = constraints.get("preservedSubject")
        forbidden = constraints.get("forbiddenChanges")
        if rtype:
            lines.append(f"\nReference type: {rtype}")
        if preserved:
            lines.append("Must stay identical to the reference: " + "; ".join(preserved))
        if forbidden:
            lines.append("Must avoid: " + "; ".join(forbidden))
    return [
        {"type": "text", "text": "\n".join(lines)},
        {"type": "image_url", "image_url": {"url": gen_uri}},
        {"type": "image_url", "image_url": {"url": ref_uri}},
    ]


def _clamp01(v: Any) -> float:
    try:
        f = float(v)
    except (TypeError, ValueError):
        return 0.0
    return max(0.0, min(1.0, f))


def _fallback(reason: str) -> Critique:
    """评判不可用时的退化结果:不通过 + 通用修正提示,让闭环还能继续。"""
    logger.warning("critique fallback: %s", reason)
    return Critique(
        passed=False,
        issues=[f"critique unavailable: {reason}"],
        fix_instruction=(
            "Regenerate keeping the reference product's logo, printed text and geometry "
            "pixel-identical; show exactly one product with no duplicates."
        ),
        scores={k: 0.0 for k in _SCORE_KEYS},
    )


def critique_image(
    generated: bytes,
    reference: bytes,
    prompt: str,
    *,
    generated_mime: str = "image/png",
    reference_mime: str = "image/png",
    constraints: dict[str, Any] | None = None,
    model: str | None = None,
    threshold: float = PASS_THRESHOLD,
    timeout: float = 60.0,
) -> Critique:
    """喂 [生成图, 产品图] 给 vision 模型,结构化评判 4 维度,返回 Critique。

    - constraints(可选):{referenceType, preservedSubject[], forbiddenChanges[]},
      来自 ReferenceLock,注入评判 prompt 让判断更贴合本次锁定的主体。
    - 解析失败 / 调用异常 → 退化为 passed=False + 通用修正提示(绝不抛),
      保证闭环不因评判失败而中断。
    """
    use_model = model or settings.vision_model
    gen_uri = _data_uri(generated, generated_mime)
    ref_uri = _data_uri(reference, reference_mime)

    try:
        resp = litellm.completion(
            model=use_model,
            messages=[
                {"role": "system", "content": _SYSTEM_PROMPT},
                {
                    "role": "user",
                    "content": _build_user_content(prompt, gen_uri, ref_uri, constraints),
                },
            ],
            response_format={"type": "json_object"},
            temperature=0.1,
            api_key=settings.openai_api_key,
            timeout=timeout,
        )
    except Exception as e:  # noqa: BLE001 — 评判失败不能中断闭环
        return _fallback(f"vision call error: {e}")

    content = (resp.choices[0].message.content or "").strip()
    try:
        data = json.loads(content)
        if not isinstance(data, dict):
            raise ValueError("critique JSON is not an object")
    except (json.JSONDecodeError, ValueError) as e:
        return _fallback(f"json parse: {e} · head={content[:80]!r}")

    raw_scores = data.get("scores")
    if not isinstance(raw_scores, dict):
        raw_scores = {}
    scores = {k: _clamp01(raw_scores.get(k)) for k in _SCORE_KEYS}

    issues_raw = data.get("issues") or []
    if isinstance(issues_raw, list):
        issues = [str(x) for x in issues_raw]
    else:
        issues = [str(issues_raw)]

    fix_instruction = str(data.get("fix_instruction") or "").strip()

    passed = all(scores[k] >= threshold for k in _SCORE_KEYS)

    logger.info(
        "critique · model=%s passed=%s min=%.2f scores=%s",
        use_model, passed, min(scores.values()), scores,
    )
    return Critique(
        passed=passed,
        issues=issues,
        fix_instruction=fix_instruction,
        scores=scores,
    )
