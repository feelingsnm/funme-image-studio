"""T2.2 smoke 测试 · 真出图,验证 v1a 三条硬约束

用法:
    .\.venv\Scripts\python.exe scripts\smoke_test_image.py --n 4
    .\.venv\Scripts\python.exe scripts\smoke_test_image.py --n 1 --prompt "a tiny test"

验收:
- N 张 PNG 落盘到 output/ 且 PNG header 合法(\x89PNG)
- 单图成本 ≤ $0.30
- 4 张并行墙钟 ≤ 30s

⚠️ 真扣费 · 默认 --n 4 大约花费 $0.16-$1.04(看 quality)
"""
from __future__ import annotations

import argparse
import asyncio
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app.image_gen import generate_batch
from app.config import settings


DEFAULT_PROMPT = (
    "A nearby photographer captures a product-focused commercial moment with crisp clarity. "
    "The featured product is a white cream matte handheld electric fan. "
    "Highlight: portable and quiet operation. "
    "Avoid plastic skin, avoid beauty-filter aesthetics."
)


async def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--n", type=int, default=4, help="生成几张(默认 4)")
    parser.add_argument("--prompt", default=DEFAULT_PROMPT)
    parser.add_argument("--aspect", default="1:1")
    parser.add_argument("--quality", default="medium", help="auto / low / medium / high(P0-B 起默认 medium)")
    args = parser.parse_args()

    print(f"[INFO] model={settings.image_model} n={args.n} aspect={args.aspect} quality={args.quality}")
    print(f"[INFO] prompt: {args.prompt[:80]}...")
    print(f"[INFO] output_dir: {settings.output_path}")
    print()

    result = await generate_batch(
        args.prompt,
        n=args.n,
        aspect=args.aspect,
        quality=args.quality,
    )

    print(f"[OK]  batch_id={result.batch_id}")
    print(f"[OK]  elapsed={result.elapsed_seconds:.2f}s  total_cost=${result.total_cost_usd:.4f}")
    print(f"[OK]  per-image cost ~${result.total_cost_usd / args.n:.4f}")
    print()

    # === v1a 硬约束检查 ===
    per_image = result.total_cost_usd / args.n
    pass_cost = per_image <= 0.30
    pass_time = result.elapsed_seconds <= 30.0 if args.n >= 4 else True
    print("v1a 硬约束检查:")
    print(f"  [{'PASS' if pass_cost else 'FAIL'}] 单图成本 ≤ $0.30  (实测 ${per_image:.4f})")
    print(f"  [{'PASS' if pass_time else 'FAIL'}] 4 张并行墙钟 ≤ 30s (实测 {result.elapsed_seconds:.2f}s, n={args.n})")
    print()

    # === 落盘文件 + PNG header 验证 ===
    print("落盘文件:")
    all_valid = True
    for img in result.images:
        raw = img.file_path.read_bytes()
        is_png = raw.startswith(b"\x89PNG\r\n\x1a\n")
        flag = "PNG" if is_png else "BAD"
        print(f"  [{flag}] {img.file_path.name}  size={img.file_size}B  cost=${img.cost_usd:.4f}")
        if not is_png:
            all_valid = False

    print()
    if pass_cost and pass_time and all_valid:
        print("[OK]  T2.2 smoke 全部通过")
        return 0
    print("[FAIL] 至少一项不通过,看上面 PASS/FAIL")
    return 1


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
