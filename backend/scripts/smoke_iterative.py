r"""T3b.0.2 · 最小 agentic 闭环验证脚本 · 生成→评判→修正→选最佳

复刻 ChatGPT web 端的编排闭环(裸调一次 image_edit 只是它的第一步):
    round 0:以产品图为底 generate_one → critique_image
    若不通过:把 fix_instruction 拼到 prompt 末尾,再 generate_one(以「上一版图」
             或「原产品图」为 edit 底,--strategy 控制),再 critique …
    循环到 passed 或 max_rounds。
    **保留历史评分最高的一版**(image_edit 不保证单调收敛,修了 logo 可能崩了手)。

每轮图落盘到 output/iter/<run>_r<k>_<tag>.png,并打印每轮 Critique。

⚠️ 真扣费:每个 attempt = 1 次 image_edit(~$0.13)+ 1 次 vision 评判(~$0.012)。
   --strategy both 的修正轮会跑两个底图 → attempt 翻倍。本脚本是 T3b.0.3 真跑验证用。

用法:
    .\.venv\Scripts\python.exe scripts\smoke_iterative.py path\to\product.png
    .\.venv\Scripts\python.exe scripts\smoke_iterative.py product.png --max-rounds 3 --strategy both
    .\.venv\Scripts\python.exe scripts\smoke_iterative.py product.png --constraints lock.json
"""
from __future__ import annotations

import argparse
import json
import sys
import time
from dataclasses import dataclass
from datetime import datetime
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app.config import settings
from app.image_critic import Critique, critique_image
from app.image_gen import generate_one
from app.reference_analyzer import mime_for_ext


DEFAULT_PROMPT = (
    "A nearby photographer captures a product-focused commercial moment with crisp clarity. "
    "A young person holds the featured handheld electric fan close, enjoying its cool breeze outdoors. "
    "Keep the product's logo, printed text and overall geometry identical to the reference."
)


@dataclass
class Attempt:
    """闭环里的一次「生成 + 评判」尝试。"""

    round: int
    tag: str  # "ref"(第0轮以产品图为底)/ "prev"(上一版图)/ "reference"(回退产品图)
    file_path: Path
    critique: Critique
    cost: float
    prompt: str


def _print_attempt(a: Attempt) -> None:
    c = a.critique
    flag = "PASS" if c.passed else "FAIL"
    scores = " ".join(f"{k}={v:.2f}" for k, v in c.scores.items())
    print(f"  [r{a.round}:{a.tag}] [{flag}] min={c.min_score:.2f}  {scores}  (${a.cost:.4f})")
    print(f"          file: {a.file_path.name}")
    if c.issues:
        print(f"          issues: {'; '.join(c.issues)}")
    if c.fix_instruction:
        print(f"          fix: {c.fix_instruction}")


def main() -> int:
    parser = argparse.ArgumentParser(description="最小 agentic 闭环验证(生成→评判→修正→选最佳)")
    parser.add_argument("product", help="产品参考图路径(闭环以它为 ground truth 评判)")
    parser.add_argument("--prompt", default=DEFAULT_PROMPT, help="基础生成 prompt")
    parser.add_argument("--prompt-file", help="从文件读 prompt(覆盖 --prompt)")
    parser.add_argument("--max-rounds", type=int, default=2, help="最多修正轮数(默认 2)")
    parser.add_argument(
        "--strategy",
        choices=["prev", "reference", "both"],
        default="both",
        help="修正轮 edit 底图:prev=上一版 / reference=原产品图 / both=两种都试(默认)",
    )
    parser.add_argument("--quality", default=settings.image_quality, help="出图质量(默认取 settings)")
    parser.add_argument("--size", default="1024x1024", help="gpt-image-1 size")
    parser.add_argument("--run", default=datetime.now().strftime("%m%d_%H%M%S"), help="本次运行标识(文件名前缀)")
    parser.add_argument("--constraints", help="JSON 文件:{referenceType, preservedSubject[], forbiddenChanges[]}")
    args = parser.parse_args()

    product_path = Path(args.product)
    if not product_path.is_file():
        print(f"[ERR] 产品图不存在: {product_path}")
        return 2

    base_prompt = args.prompt
    if args.prompt_file:
        base_prompt = Path(args.prompt_file).read_text(encoding="utf-8").strip()

    constraints = None
    if args.constraints:
        constraints = json.loads(Path(args.constraints).read_text(encoding="utf-8"))

    ref_bytes = product_path.read_bytes()
    ref_name = product_path.name
    ref_mime = mime_for_ext(product_path.suffix)
    fidelity = settings.image_input_fidelity

    out_dir = settings.output_path / "iter"
    out_dir.mkdir(parents=True, exist_ok=True)

    print(f"[INFO] image_model={settings.image_model} vision={settings.vision_model}")
    print(f"[INFO] product={ref_name} ({len(ref_bytes)}B) mime={ref_mime}")
    print(f"[INFO] max_rounds={args.max_rounds} strategy={args.strategy} "
          f"quality={args.quality} fidelity={fidelity} size={args.size}")
    print(f"[INFO] out_dir={out_dir}  run={args.run}")
    print(f"[INFO] prompt: {base_prompt[:90]}...")
    print()

    attempts: list[Attempt] = []
    total_cost = 0.0
    started = time.perf_counter()

    def run_attempt(round_idx: int, tag: str, edit_base: bytes, prompt_cur: str) -> tuple[Attempt, bytes]:
        gen_bytes, cost = generate_one(
            prompt_cur,
            size=args.size,
            quality=args.quality,
            reference_images=[(ref_name, edit_base, ref_mime)],
            input_fidelity=fidelity,
        )
        fpath = out_dir / f"{args.run}_r{round_idx}_{tag}.png"
        fpath.write_bytes(gen_bytes)
        crit = critique_image(
            gen_bytes,
            ref_bytes,
            prompt_cur,
            generated_mime="image/png",
            reference_mime=ref_mime,
            constraints=constraints,
        )
        att = Attempt(round_idx, tag, fpath, crit, cost, prompt_cur)
        attempts.append(att)
        _print_attempt(att)
        return att, gen_bytes

    # ---- round 0:以产品图为底 ----
    print("=== round 0 (base = reference product) ===")
    att0, last_best_gen = run_attempt(0, "ref", ref_bytes, base_prompt)
    total_cost += att0.cost
    last_fix = att0.critique.fix_instruction
    done = att0.critique.passed

    # ---- 修正轮 ----
    k = 1
    while not done and k <= args.max_rounds:
        prompt_cur = f"{base_prompt} {last_fix}".strip() if last_fix else base_prompt
        print(f"\n=== round {k} (fix applied) ===")

        bases: list[tuple[str, bytes]] = []
        if args.strategy in ("prev", "both"):
            bases.append(("prev", last_best_gen))
        if args.strategy in ("reference", "both"):
            bases.append(("reference", ref_bytes))

        round_pairs: list[tuple[Attempt, bytes]] = []
        for tag, base in bases:
            att, gen = run_attempt(k, tag, base, prompt_cur)
            total_cost += att.cost
            round_pairs.append((att, gen))

        # 该轮评分最高者 → 下一轮的 prev 底 + fix 来源
        best_att, best_gen = max(round_pairs, key=lambda p: p[0].critique.min_score)
        last_best_gen = best_gen
        last_fix = best_att.critique.fix_instruction
        if any(att.critique.passed for att, _ in round_pairs):
            done = True
        k += 1

    elapsed = time.perf_counter() - started

    # ---- 选历史最佳版(非最后一版) ----
    best = max(attempts, key=lambda a: a.critique.min_score)

    print("\n" + "=" * 60)
    print(f"[DONE] attempts={len(attempts)}  rounds_run={attempts[-1].round}  "
          f"elapsed={elapsed:.1f}s  total_cost=${total_cost:.4f}")
    print(f"[BEST] r{best.round}:{best.tag}  min_score={best.critique.min_score:.2f}  "
          f"passed={best.critique.passed}")
    print(f"[BEST] file: {best.file_path}")
    print("[BEST] scores: " + " ".join(f"{k}={v:.2f}" for k, v in best.critique.scores.items()))
    converged = any(a.critique.passed for a in attempts)
    print(f"[INFO] converged (some attempt passed): {converged}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
