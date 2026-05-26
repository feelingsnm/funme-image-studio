"""地基验证 · gpt-image-2 在 image_edit 链路里能不能直接出「成品营销海报」

不改任何生产代码,只复用 app.image_gen.generate_one(reference_images=...) 真跑一次。
核心未知数:模型在保住产品(logo/LCD)的同时,能不能把
  - 大标题艺术字 / feature 图标列表 / 营销徽章
画清楚、不拼错、位置可控。

新增 logo 叠加验证:--logo <path> 把商标作为第二张参考图传入,prompt 指明叠到某角,
看模型能否「原样叠加 logo 到指定角落」(多图角色理解 + logo 不重绘)。

用法:
    .\.venv\Scripts\python.exe scripts\probe_poster.py
    .\.venv\Scripts\python.exe scripts\probe_poster.py --only horizontal --quality medium
    .\.venv\Scripts\python.exe scripts\probe_poster.py --only horizontal --quality medium --logo test_logo.png --corner tr

⚠️ 真扣费 · gpt-image-2 medium ~$0.03/张 · high ~$0.07/张
"""
from __future__ import annotations

import argparse
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app.image_gen import generate_one
from app.config import settings

# 用户提供的干净风扇产品图(正面 · funme logo + LCD 清晰)
PRODUCT_IMG = Path(r"C:\Users\feelingsnm\Desktop\生图资料库\风格1\产品参考图.png")

OUT_DIR = Path(__file__).resolve().parent.parent / "output" / "probe"

CORNER_LABEL = {"tl": "top-left", "tr": "top-right", "bl": "bottom-left", "br": "bottom-right"}

# ---- 横版:复刻 Image #2(funme Coachella banner)· 一步给足要素 ----
HORIZONTAL_PROMPT = (
    "Design a horizontal summer advertising banner for a handheld fan. "
    "Keep the provided fan EXACTLY as shown — same shape, same orange blades, "
    "the 'funme' wordmark on the hub and the LCD display must stay sharp and unchanged — "
    "held upright in a raised hand on the right side of the frame. "
    "Background: a vibrant Coachella music festival at golden-hour sunset, a big crowd with "
    "raised hands, palm trees, a stage and a ferris wheel. "
    "Top-left bold headline on two lines: 'POWERFUL WIND.' in white, 'ALL-DAY COOL.' in orange. "
    "Below it a white script subtitle: 'Stay Cool. Stay Wild.'. "
    "Bottom-left a row of four feature icons, each with a bold label and a small sub-label: "
    "'POWERFUL AIRFLOW', '10000mAh BATTERY', '4 SPEEDS', 'POWER BANK'. "
    "Top-right a round stamp badge reading 'COACHELLA READY'. "
    "Commercial poster layout, crisp legible typography, high contrast."
)

# ---- 竖版:复刻 Image #1(Large Fan Blades)· 人物场景 + 排版 ----
VERTICAL_PROMPT = (
    "Design a vertical summer advertising poster for a handheld fan. "
    "A young woman at a Coachella festival at golden hour holds the provided fan up to her cheek. "
    "Keep the fan EXACTLY as shown — same shape, orange blades, the 'funme' wordmark and the LCD "
    "display must stay sharp and unchanged. "
    "Top of the poster: a large warm brush-script headline 'Large Fan Blades', "
    "with a smaller script line below it 'Cools down fast.'. "
    "Down the left edge, a vertical list of four feature rows, each an outline icon plus a bold "
    "label and a thin sub-label: 'LARGE BLADES / Powerful Airflow', 'COOLS DOWN FAST / Instant Refresh', "
    "'LONG LASTING / All-Day Comfort', 'WHISPER QUIET / Enjoy the Moment'. "
    "Warm cinematic golden tone, crisp legible typography."
)

VARIANTS = {
    "horizontal": ("1536x1024", HORIZONTAL_PROMPT),
    "vertical": ("1024x1536", VERTICAL_PROMPT),
}


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--only", choices=["horizontal", "vertical"], default=None)
    parser.add_argument("--quality", default="high", help="auto / low / medium / high")
    parser.add_argument("--logo", default=None, help="商标图路径(相对则在 output/probe 下找)")
    parser.add_argument("--corner", default="tr", choices=["tl", "tr", "bl", "br"])
    args = parser.parse_args()

    if not PRODUCT_IMG.exists():
        print(f"[FAIL] 产品图不存在: {PRODUCT_IMG}")
        return 1

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    ref: list[tuple[str, bytes, str]] = [("product.png", PRODUCT_IMG.read_bytes(), "image/png")]

    logo_note = ""
    logo_tag = ""
    if args.logo:
        logo_path = Path(args.logo)
        if not logo_path.is_absolute():
            logo_path = OUT_DIR / args.logo
        if not logo_path.exists():
            print(f"[FAIL] logo 不存在: {logo_path}")
            return 1
        ref.append(("logo.png", logo_path.read_bytes(), "image/png"))
        corner = CORNER_LABEL[args.corner]
        logo_note = (
            f" The SECOND provided image is a separate brand logo — composite it onto the "
            f"{corner} corner of the poster at a tasteful size, keep it pixel-faithful and "
            f"undistorted, do NOT redraw, restyle or re-letter it."
        )
        logo_tag = f"_logo-{args.corner}"

    todo = [args.only] if args.only else ["horizontal", "vertical"]
    print(f"[INFO] model={settings.image_model}  product={PRODUCT_IMG.name}")
    print(f"[INFO] refs={len(ref)} (logo={'yes ' + args.corner if args.logo else 'no'})  variants={todo}\n")

    total_cost = 0.0
    for name in todo:
        size, base_prompt = VARIANTS[name]
        prompt = base_prompt + logo_note
        print(f"--- {name} (size={size}, refs={len(ref)}) ---")
        t0 = time.perf_counter()
        raw, cost = generate_one(prompt, size=size, quality=args.quality, reference_images=ref)
        dt = time.perf_counter() - t0
        out = OUT_DIR / f"poster_{name}_{args.quality}{logo_tag}.png"
        out.write_bytes(raw)
        total_cost += cost
        print(f"[OK] {out}  {len(raw)}B  {dt:.1f}s  ${cost:.4f}\n")

    print(f"[DONE] total ${total_cost:.4f} · 看 {OUT_DIR}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
