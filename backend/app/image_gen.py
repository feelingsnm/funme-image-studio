"""图像生成 · 接 litellm → OpenAI Image API

T2.2 阶段:**prompt-only**(不传参考图 bytes),Phase 3 才补 bytes 真传。
v1a 验收硬约束:
  - 单图成本 ≤ $0.30
  - 4 张并行墙钟 ≤ 30s

模型可换:Settings.image_model(默认 gpt-image-2 · 2026-05-25 起,产品/logo 保真
一步跨过 gpt-image-1 天花板,见 docs/PHASE3C_MODEL_UPGRADE.md)。Compiler 是
provider-agnostic,换 Flux Kontext 等只需改本文件 + .env。

关键:gpt-image-1 不支持 seed(我们接收 seed 参数但不传给模型,仅作 audit),
也不支持 任意 px,只能 1024x1024 / 1024x1536 / 1536x1024 / auto。
gpt-image-2 / 1.5 自动 high fidelity,不接受 input_fidelity(见 _accepts_input_fidelity)。
自定义 WxH 在 Phase 4 由 Pillow 中心裁切处理。
"""
from __future__ import annotations

import asyncio
import base64
import io
import logging
import time
import uuid
from dataclasses import dataclass, field
from pathlib import Path

import litellm
from PIL import Image

from app.config import settings

logger = logging.getLogger("funme.image_gen")


def _accepts_input_fidelity(model: str) -> bool:
    """是否接受 input_fidelity 参数。

    gpt-image-2 / gpt-image-1.5 自动以 high fidelity 处理每张输入图,API **不接受**
    input_fidelity(传了会报错);仅 gpt-image-1 / gpt-image-1-mini 接受。
    """
    return model.startswith("gpt-image-1") and "1.5" not in model


# 瞬时错误特征串:高并发下 OpenAI 掐连接 / 超时 / 5xx,值得重试(区别于审核/4xx 永久错误)
_TRANSIENT_MARKERS = (
    "server disconnected",
    "remoteprotocolerror",
    "connection",
    "timeout",
    "timed out",
    "internalservererror",
    "503",
    "502",
    "overloaded",
)


def _is_transient_error(err_text: str) -> bool:
    """判断异常是否为可重试的瞬时错误(连接掉线/超时/5xx),而非永久错误。"""
    low = err_text.lower()
    return any(m in low for m in _TRANSIENT_MARKERS)


# ============================================================
# 数据结构
# ============================================================

@dataclass
class ImageResult:
    """单张图的产出 · 落盘 + 元数据"""
    file_path: Path
    file_size: int
    cost_usd: float
    # 后端落盘后的 web URL(/output/...,前端拼 API_BASE)
    url: str
    # gpt-image-1 不返 seed,这里用 batch_id + index 作可复现标识
    seed: int


@dataclass
class BatchResult:
    """一批 N 张图的汇总"""
    batch_id: str
    images: list[ImageResult]
    total_cost_usd: float
    elapsed_seconds: float
    model: str
    size: str
    prompt: str
    # 各张图的失败原因(成功时空)
    errors: list[str] = field(default_factory=list)


# ============================================================
# Aspect → size 映射
# ============================================================

# gpt-image-1 支持的 size(2025 年文档)
_SUPPORTED_SIZES = {"1024x1024", "1024x1536", "1536x1024", "auto"}

_ASPECT_TO_SIZE: dict[str, str] = {
    "1:1": "1024x1024",
    "9:16": "1024x1536",
    "2:3": "1024x1536",
    "4:5": "1024x1536",   # 接近 4:5,Phase 4 Pillow 裁切到精确比例
    "16:9": "1536x1024",
    "3:2": "1536x1024",
}


# Phase 4 · 精确目标像素 · gpt-image-1 只出 4 种 size,落盘前 Pillow 裁到精确比例/像素
_ASPECT_TARGET: dict[str, tuple[int, int]] = {
    "1:1": (1024, 1024),
    "4:5": (1024, 1280),
    "9:16": (1080, 1920),
    "2:3": (1024, 1536),
    "16:9": (1920, 1080),
    "3:2": (1536, 1024),
}


def resolve_target_size(aspect: str) -> tuple[int, int] | None:
    """前端 aspect → 精确输出像素(w,h)。

    - preset → 映射到精确比例的标准尺寸
    - 自定义 "WxH" → 直接解析
    - "auto" / 未知 → None(保持模型原输出,不裁)
    """
    if not aspect:
        return None
    if aspect in _ASPECT_TARGET:
        return _ASPECT_TARGET[aspect]
    if "x" in aspect.lower():
        try:
            w_str, h_str = aspect.lower().split("x", 1)
            w, h = int(w_str), int(h_str)
            if w > 0 and h > 0:
                return (w, h)
        except ValueError:
            pass
    return None


def _crop_to_aspect(raw: bytes, target_w: int, target_h: int) -> bytes:
    """中心 cover-crop 到 target 比例,再缩放到精确 (target_w, target_h),返回 PNG bytes。

    源尺寸已等于目标 → 原样返回(免无谓重编码)。
    """
    img = Image.open(io.BytesIO(raw))
    src_w, src_h = img.size
    if (src_w, src_h) == (target_w, target_h):
        return raw
    if img.mode not in ("RGB", "RGBA"):
        img = img.convert("RGB")

    target_ratio = target_w / target_h
    src_ratio = src_w / src_h
    if src_ratio > target_ratio:
        # 源更宽 → 裁掉左右
        new_w = round(src_h * target_ratio)
        left = (src_w - new_w) // 2
        box = (left, 0, left + new_w, src_h)
    else:
        # 源更高 → 裁掉上下
        new_h = round(src_w / target_ratio)
        top = (src_h - new_h) // 2
        box = (0, top, src_w, top + new_h)

    cropped = img.crop(box).resize((target_w, target_h), Image.LANCZOS)
    out = io.BytesIO()
    cropped.save(out, format="PNG")
    return out.getvalue()


def aspect_to_size(aspect: str) -> str:
    """前端 aspect 字符串映射到 gpt-image-1 size。

    - 命中 preset → 用对应 size
    - 自定义 "WxH" → 按横竖比例就近匹配
    - 兜底 → 1024x1024
    """
    if not aspect:
        return "1024x1024"
    if aspect in _SUPPORTED_SIZES:
        return aspect
    if aspect in _ASPECT_TO_SIZE:
        return _ASPECT_TO_SIZE[aspect]

    # 自定义 "WxH"
    if "x" in aspect.lower():
        try:
            w_str, h_str = aspect.lower().split("x", 1)
            w, h = int(w_str), int(h_str)
            ratio = w / h
            if ratio > 1.2:
                return "1536x1024"   # 横
            if ratio < 0.83:
                return "1024x1536"   # 竖
            return "1024x1024"       # 接近方
        except (ValueError, ZeroDivisionError):
            pass
    return "1024x1024"


# ============================================================
# 单张生成
# ============================================================

# 参考图条目 · (filename, bytes, mime) tuple,跨线程安全(bytes 不可变)
ReferenceFile = tuple[str, bytes, str]


def generate_one(
    prompt: str,
    *,
    model: str | None = None,
    size: str = "1024x1024",
    quality: str = "auto",
    seed: int | None = None,
    timeout: float | None = None,
    reference_images: list[ReferenceFile] | None = None,
    input_fidelity: str = "high",
) -> tuple[bytes, float]:
    """同步调一次图像生成,返回 (png_bytes, cost_usd)。

    - reference_images 非空 → 走 image_edit(image-to-image,参考图 bytes 真传),
      这是 Phase 3 "主体不变形" 的关键:gpt-image-1 edit 端点以输入图为底重绘,
      而非纯 text-to-image 凭空生成(对齐 decisions §D2 "参考图必须真传 bytes")。
    - reference_images 为空 → 回退 image_generation(text-to-image),仅供无参考图测试。

    seed 参数只作 audit 标记,gpt-image-1 不消费(不返 deterministic seed)。
    """
    use_model = model or settings.image_model
    if timeout is None:
        timeout = settings.image_timeout_seconds
    if size not in _SUPPORTED_SIZES:
        size = "1024x1024"

    mode = "edit" if reference_images else "gen"
    max_attempts = max(1, settings.image_max_retries + 1)
    started = time.perf_counter()

    resp = None
    for attempt in range(1, max_attempts + 1):
        try:
            if reference_images:
                # litellm image_edit 对 image 参数调 .read(),需 file-like 而非 tuple。
                # 每次尝试都现做 fresh BytesIO(.read() 消费指针,重试 / 并行都不能复用)。
                files: list[io.BytesIO] = []
                for fname, data, _mime in reference_images:
                    bio = io.BytesIO(data)
                    bio.name = fname
                    files.append(bio)
                edit_kwargs: dict = dict(
                    image=files[0] if len(files) == 1 else files,
                    prompt=prompt,
                    model=use_model,
                    n=1,
                    size=size,
                    quality=quality,
                    api_key=settings.openai_api_key,
                    timeout=timeout,
                )
                # gpt-image-2 / 1.5 自动 high fidelity 且不接受该参数;仅旧 gpt-image-1/mini 传。
                if _accepts_input_fidelity(use_model):
                    edit_kwargs["input_fidelity"] = input_fidelity  # 保住 logo/人脸
                resp = litellm.image_edit(**edit_kwargs)
            else:
                resp = litellm.image_generation(
                    prompt=prompt,
                    model=use_model,
                    n=1,
                    size=size,
                    quality=quality,
                    api_key=settings.openai_api_key,
                    timeout=timeout,
                )
            break  # 成功,跳出重试循环
        except Exception as e:
            # 瞬时错误(连接掉线/超时/5xx)且还有重试机会 → 退避后重试;否则上抛
            if attempt < max_attempts and _is_transient_error(str(e)):
                backoff = 2.0 * attempt
                logger.warning(
                    "image_%s transient error (attempt %d/%d), retry in %.0fs: %s",
                    mode, attempt, max_attempts, backoff, e,
                )
                time.sleep(backoff)
                continue
            logger.exception("image_%s failed (attempt %d/%d): %s", mode, attempt, max_attempts, e)
            raise

    # gpt-image-1 总是 b64_json
    data_items = resp.data or []
    if not data_items:
        raise RuntimeError(f"image_{mode} returned empty data")
    b64 = getattr(data_items[0], "b64_json", None) or data_items[0].get("b64_json")  # type: ignore[union-attr]
    if not b64:
        raise RuntimeError(f"image_{mode} returned no b64_json (got URL? gpt-image-1 不应该走 URL 模式)")
    raw = base64.b64decode(b64)

    # 成本:litellm hidden_params['response_cost']
    cost = float(getattr(resp, "_hidden_params", {}).get("response_cost") or 0.0)
    elapsed = time.perf_counter() - started
    logger.info(
        "generate_one · mode=%s model=%s size=%s refs=%d elapsed=%.2fs cost=$%.4f bytes=%d",
        mode, use_model, size, len(reference_images or []), elapsed, cost, len(raw),
    )
    return raw, cost


# ============================================================
# 批量并行
# ============================================================

async def generate_batch(
    prompt: str,
    *,
    n: int = 4,
    aspect: str = "1:1",
    quality: str = "auto",
    model: str | None = None,
    output_dir: Path | None = None,
    reference_images: list[ReferenceFile] | None = None,
    input_fidelity: str = "high",
) -> BatchResult:
    """N 张并行 · asyncio.to_thread 包装同步 litellm 调用。

    reference_images 非空 → N 张都以同一组参考图为底走 image_edit(主体不变形)。
    任一子任务失败 → 整批 raise(对齐 PRD §8.4 "任一失败整批回滚")。
    落盘到 output_dir/<batch_id>_<idx>.png。
    """
    use_model = model or settings.image_model
    size = aspect_to_size(aspect)
    batch_id = f"b_{uuid.uuid4().hex[:10]}"
    out_root = output_dir or settings.output_path
    out_root.mkdir(parents=True, exist_ok=True)

    started = time.perf_counter()

    # 限并发:全并发(如 n=8)会让 OpenAI 掐连接且每张更慢。信号量把同时在飞的请求
    # 压到 image_max_concurrency,超出的排队;每张内部还有瞬时错误重试(见 generate_one)。
    sem = asyncio.Semaphore(max(1, settings.image_max_concurrency))

    async def _gen_with_sem() -> tuple[bytes, float]:
        async with sem:
            return await asyncio.to_thread(
                generate_one,
                prompt,
                model=use_model,
                size=size,
                quality=quality,
                reference_images=reference_images,
                input_fidelity=input_fidelity,
            )

    # gather + return_exceptions=False:任一(重试后仍)失败就抛(对齐 PRD §8.4 整批回滚)
    results = await asyncio.gather(*[_gen_with_sem() for _ in range(n)])

    # 落盘 · Phase 4:落盘前裁到精确目标像素(自定义 WxH / preset 精确比例)
    target = resolve_target_size(aspect)
    images: list[ImageResult] = []
    total_cost = 0.0
    for idx, (raw, cost) in enumerate(results):
        if target:
            raw = _crop_to_aspect(raw, target[0], target[1])
        fname = f"{batch_id}_{idx}.png"
        fpath = out_root / fname
        fpath.write_bytes(raw)
        images.append(
            ImageResult(
                file_path=fpath,
                file_size=len(raw),
                cost_usd=cost,
                url=f"/output/{fname}",
                seed=hash((batch_id, idx)) & 0xFFFFFFFF,
            )
        )
        total_cost += cost

    elapsed = time.perf_counter() - started
    logger.info(
        "generate_batch · batch=%s n=%d size=%s model=%s elapsed=%.2fs total=$%.4f",
        batch_id, n, size, use_model, elapsed, total_cost,
    )
    return BatchResult(
        batch_id=batch_id,
        images=images,
        total_cost_usd=total_cost,
        elapsed_seconds=elapsed,
        model=use_model,
        size=size,
        prompt=prompt,
    )
