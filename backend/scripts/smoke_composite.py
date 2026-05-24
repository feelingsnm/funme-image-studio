r"""T3b.2.1 · 2B 合成真跑验证 · 把真实产品贴回生成图的 logo 区

链路:
    生成图(人景,logo 崩) + 去背产品图(RGBA)
    → detect_product_bbox(gpt-4o 定位)→ composite_product(Pillow alpha 合成)
    → 落盘合成图;--critique 时再评一次,看 logo 分是否从 0 升上来。

验收(T3b.2.1):合成后产品区域 = 真实像素,logo 100% 正确。

⚠️ detect bbox 真调 gpt-4o(~$0.01);--critique 再 +$0.012。合成本身不烧钱。

用法:
    .\.venv\Scripts\python.exe scripts\smoke_composite.py 生成图.png 去背产品.png --critique
    .\.venv\Scripts\python.exe scripts\smoke_composite.py gen.png prod_rgba.png --reference 原产品白底.png
"""
from __future__ import annotations

import argparse
import sys
from datetime import datetime
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app.compositor import composite_product, detect_product_bbox
from app.config import settings
from app.reference_analyzer import mime_for_ext

# Windows GBK console 打不出部分 Unicode 符号 → 统一 UTF-8 输出,避免 print 崩
try:
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")  # type: ignore[union-attr]
except Exception:  # noqa: BLE001
    pass


def main() -> int:
    parser = argparse.ArgumentParser(description="2B 合成真跑:产品 PNG 贴回生成图 logo 区")
    parser.add_argument("generated", help="生成图路径(人景,logo 崩的那张)")
    parser.add_argument("product", help="去背产品图路径(RGBA 透明 PNG)")
    parser.add_argument("--reference", help="bbox 定位 / 评判用的产品参考图(默认 = product)")
    parser.add_argument("--critique", action="store_true", help="合成后再评判一次(真扣费),看 logo 分")
    parser.add_argument("--run", default=datetime.now().strftime("%m%d_%H%M%S"))
    args = parser.parse_args()

    gen_path = Path(args.generated)
    prod_path = Path(args.product)
    ref_path = Path(args.reference) if args.reference else prod_path
    for p in (gen_path, prod_path, ref_path):
        if not p.is_file():
            print(f"[ERR] 文件不存在: {p}")
            return 2

    gen_bytes = gen_path.read_bytes()
    prod_bytes = prod_path.read_bytes()
    ref_bytes = ref_path.read_bytes()
    gen_mime = mime_for_ext(gen_path.suffix)
    ref_mime = mime_for_ext(ref_path.suffix)

    out_dir = settings.output_path / "iter"
    out_dir.mkdir(parents=True, exist_ok=True)

    print(f"[INFO] vision={settings.vision_model}")
    print(f"[INFO] generated={gen_path.name}  product(rgba)={prod_path.name}  reference={ref_path.name}")

    # 1) 定位产品 bbox
    bbox = detect_product_bbox(
        gen_bytes, ref_bytes,
        generated_mime=gen_mime, reference_mime=ref_mime,
    )
    if bbox is None:
        print("[FAIL] bbox 定位失败(返回 None),无法合成。看日志 warning。")
        return 1
    print(f"[OK]  bbox = x={bbox.x:.3f} y={bbox.y:.3f} w={bbox.w:.3f} h={bbox.h:.3f}")

    # 2) 合成
    composited = composite_product(gen_bytes, prod_bytes, bbox)
    out_path = out_dir / f"composite_{args.run}.png"
    out_path.write_bytes(composited)
    print(f"[OK]  composited → {out_path}")

    # 3) 可选:再评判一次,看 logo 分
    if args.critique:
        from app.image_critic import critique_image

        before = critique_image(gen_bytes, ref_bytes, "(post-composite check)",
                                generated_mime=gen_mime, reference_mime=ref_mime)
        after = critique_image(composited, ref_bytes, "(post-composite check)",
                               generated_mime="image/png", reference_mime=ref_mime)
        print(f"[CRIT] logo  before={before.scores.get('logo', 0):.2f}  after={after.scores.get('logo', 0):.2f}")
        print(f"[CRIT] all   before: {before.scores}")
        print(f"[CRIT] all   after:  {after.scores}")
        if after.scores.get("logo", 0) > before.scores.get("logo", 0):
            print("[OK]  composite raised the logo score")
        else:
            print("[WARN] logo score not raised - check bbox accuracy / pose match")

    return 0


if __name__ == "__main__":
    sys.exit(main())
