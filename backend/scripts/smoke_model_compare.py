r"""模型对比验证 · gpt-image-1 vs gpt-image-2 / 1.5 · 单变量看模型差异

背景:OpenAI 文档显示 gpt-image-2 自动以 high fidelity 处理所有输入图,产品 / 文字
一致性应远强于 gpt-image-1。ChatGPT web 端很可能已用新模型(chatgpt-image-latest)。
本脚本用**同一套 prompt + 同一张产品图**,只换 model,真跑对比产品保真。

⚠️ 真扣费:每个 model = 1 次 image_edit + 1 次 critique。新模型可能更贵。

用法:
  .\.venv\Scripts\python.exe scripts\smoke_model_compare.py output\uploads\xxx.png ^
      --prompt-file output\festival_prompt.txt --models gpt-image-1,gpt-image-2
"""
from __future__ import annotations

import argparse
import base64
import io
import sys
import time
from datetime import datetime
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import litellm

from app.config import settings
from app.image_critic import critique_image
from app.reference_analyzer import mime_for_ext

try:
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")  # type: ignore[union-attr]
except Exception:  # noqa: BLE001
    pass


def _accepts_input_fidelity(model: str) -> bool:
    # gpt-image-2 / 1.5 自动 high fidelity,API 不接受 input_fidelity 参数;
    # 仅 gpt-image-1 / gpt-image-1-mini 接受。
    return model.startswith("gpt-image-1") and "1.5" not in model


def edit_once(model: str, prompt: str, img_bytes: bytes, fname: str,
              size: str, quality: str) -> tuple[bytes, float]:
    bio = io.BytesIO(img_bytes)
    bio.name = fname
    kwargs: dict = dict(
        image=bio, prompt=prompt, model=model, n=1, size=size, quality=quality,
        api_key=settings.openai_api_key, timeout=180.0,
    )
    if _accepts_input_fidelity(model):
        kwargs["input_fidelity"] = settings.image_input_fidelity
    resp = litellm.image_edit(**kwargs)
    item = resp.data[0]
    b64 = getattr(item, "b64_json", None) or item.get("b64_json")  # type: ignore[union-attr]
    raw = base64.b64decode(b64)
    cost = float(getattr(resp, "_hidden_params", {}).get("response_cost") or 0.0)
    return raw, cost


def main() -> int:
    ap = argparse.ArgumentParser(description="gpt-image-1 vs 新模型 单变量对比")
    ap.add_argument("product", help="产品图(同时作 edit 底 + critique 参考)")
    ap.add_argument("--prompt-file", required=True)
    ap.add_argument("--models", default="gpt-image-1,gpt-image-2")
    ap.add_argument("--size", default="1024x1536")
    ap.add_argument("--quality", default=settings.image_quality)
    ap.add_argument("--run", default=datetime.now().strftime("%m%d_%H%M%S"))
    args = ap.parse_args()

    prod = Path(args.product)
    if not prod.is_file():
        print(f"[ERR] 产品图不存在: {prod}")
        return 2
    prompt = Path(args.prompt_file).read_text(encoding="utf-8").strip()
    prod_bytes = prod.read_bytes()
    prod_mime = mime_for_ext(prod.suffix)
    models = [m.strip() for m in args.models.split(",") if m.strip()]

    out_dir = settings.output_path / "iter"
    out_dir.mkdir(parents=True, exist_ok=True)

    print(f"[INFO] product={prod.name} size={args.size} quality={args.quality}")
    print(f"[INFO] models={models}")
    print(f"[INFO] prompt[:80]={prompt[:80]!r}")
    print()

    rows = []
    for model in models:
        tag = model.replace("/", "_").replace(".", "")
        print(f"=== {model} (input_fidelity={'high' if _accepts_input_fidelity(model) else 'auto/N/A'}) ===")
        t0 = time.perf_counter()
        try:
            raw, cost = edit_once(model, prompt, prod_bytes, prod.name, args.size, args.quality)
        except Exception as e:  # noqa: BLE001
            print(f"  [FAIL] {type(e).__name__}: {e}\n")
            rows.append((model, None, None, None))
            continue
        dt = time.perf_counter() - t0
        fpath = out_dir / f"cmp_{tag}_{args.run}.png"
        fpath.write_bytes(raw)
        crit = critique_image(raw, prod_bytes, prompt,
                              generated_mime="image/png", reference_mime=prod_mime)
        print(f"  [OK] {fpath.name}  {dt:.1f}s  ${cost:.4f}")
        print(f"  scores: {crit.scores}")
        if crit.issues:
            print(f"  issues: {'; '.join(crit.issues[:3])}")
        print()
        rows.append((model, crit.scores.get("logo", 0.0), crit.scores, cost))

    print("=" * 60)
    print("MODEL                logo   geometry  dup    cost")
    for model, logo, scores, cost in rows:
        if scores is None:
            print(f"{model:20s} FAILED")
        else:
            print(f"{model:20s} {logo:.2f}   {scores.get('geometry',0):.2f}     "
                  f"{scores.get('duplicates',0):.2f}   ${cost:.4f}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
