r"""T3b.2 端到端验证 · 正面约束生成 → 合成 → 评判

验证 2B 合成在「产品正面、居中」生成图上的效果(对照之前侧握图的双影问题):
  generate_one(正面约束 prompt, 以产品图为 edit 底) → 落盘草图
  → critique(合成前) → detect_product_bbox → composite_product(贴真实产品)
  → critique(合成后) → 看 logo / duplicates 分变化

⚠️ 真扣费:1 次 image_edit (~$0.13) + bbox (~$0.01) + 2 次 critique (~$0.024)。

用法:
  .\.venv\Scripts\python.exe scripts\smoke_composite_e2e.py output\product_ref.png
  .\.venv\Scripts\python.exe scripts\smoke_composite_e2e.py output\product_ref.png --prompt "..."
"""
from __future__ import annotations

import argparse
import sys
import time
from datetime import datetime
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app.compositor import composite_product, detect_product_bbox
from app.config import settings
from app.image_critic import critique_image
from app.image_gen import generate_one
from app.reference_analyzer import mime_for_ext

try:
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")  # type: ignore[union-attr]
except Exception:  # noqa: BLE001
    pass

# 强约束:产品正面、居中、完整、竖直 → 生成图产品轮廓 ≈ 正面产品图,合成才能盖准
FRONT_PROMPT = (
    "A young person holds the featured handheld fan and shows it FACE-ON to the camera. "
    "The fan is centered in the frame, fully visible from head to handle, held upright and straight, "
    "NOT tilted, occupying the central vertical region, front view directly facing the lens. "
    "Clean even studio lighting, simple uncluttered background, candid commercial feel. "
    "Keep the product's logo, printed text and geometry identical to the reference."
)


def main() -> int:
    ap = argparse.ArgumentParser(description="2B 端到端:正面生成 → 合成 → 评判")
    ap.add_argument("product", help="去背透明 RGBA 产品图(同时用作 edit 底 / bbox / 评判参考)")
    ap.add_argument("--prompt", default=FRONT_PROMPT)
    ap.add_argument("--quality", default=settings.image_quality)
    ap.add_argument("--size", default="1024x1024")
    ap.add_argument("--run", default=datetime.now().strftime("%m%d_%H%M%S"))
    args = ap.parse_args()

    prod = Path(args.product)
    if not prod.is_file():
        print(f"[ERR] 不存在: {prod}")
        return 2
    prod_bytes = prod.read_bytes()
    prod_mime = mime_for_ext(prod.suffix)

    out_dir = settings.output_path / "iter"
    out_dir.mkdir(parents=True, exist_ok=True)

    print(f"[INFO] image={settings.image_model} vision={settings.vision_model} quality={args.quality}")
    print(f"[INFO] product={prod.name}")
    print(f"[INFO] prompt: {args.prompt[:90]}...")

    started = time.perf_counter()

    # 1) 正面约束生成(以产品图为 edit 底)
    gen_bytes, gcost = generate_one(
        args.prompt, size=args.size, quality=args.quality,
        reference_images=[(prod.name, prod_bytes, prod_mime)],
        input_fidelity=settings.image_input_fidelity,
    )
    gen_path = out_dir / f"e2e_{args.run}_gen.png"
    gen_path.write_bytes(gen_bytes)
    print(f"[OK] generated -> {gen_path.name}  (${gcost:.4f})")

    # 2) 评判生成图(合成前)
    before = critique_image(gen_bytes, prod_bytes, args.prompt,
                            generated_mime="image/png", reference_mime=prod_mime)
    print(f"[CRIT] before: {before.scores}")

    # 3) 检测 bbox
    bbox = detect_product_bbox(gen_bytes, prod_bytes,
                               generated_mime="image/png", reference_mime=prod_mime)
    if bbox is None:
        print("[FAIL] bbox 定位失败")
        return 1
    print(f"[OK] bbox x={bbox.x:.3f} y={bbox.y:.3f} w={bbox.w:.3f} h={bbox.h:.3f}")

    # 4) 合成
    comp = composite_product(gen_bytes, prod_bytes, bbox)
    comp_path = out_dir / f"e2e_{args.run}_composite.png"
    comp_path.write_bytes(comp)
    print(f"[OK] composite -> {comp_path.name}")

    # 5) 评判合成图(合成后)
    after = critique_image(comp, prod_bytes, args.prompt,
                           generated_mime="image/png", reference_mime=prod_mime)
    print(f"[CRIT] after:  {after.scores}")

    elapsed = time.perf_counter() - started
    print("=" * 60)
    print(f"[DONE] elapsed={elapsed:.1f}s  cost~${gcost + 0.034:.4f}")
    print(f"[RESULT] logo {before.scores.get('logo', 0):.2f} -> {after.scores.get('logo', 0):.2f}   "
          f"duplicates {before.scores.get('duplicates', 0):.2f} -> {after.scores.get('duplicates', 0):.2f}")
    print(f"[FILES] gen={gen_path.name}  composite={comp_path.name}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
