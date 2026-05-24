r"""白底产品图 → 去背透明 RGBA · 阶段 2 合成的前置工具

做法:从图像四边 + 四角种子点 flood-fill,把与边界连通的白色区域抹成透明。
关键优点:产品**内部**的白(funme logo 白字 / LCD 数字 / 高光)被产品包围、
不与边界白连通,因此 floodfill 到不了 → 保留,不会被挖空。

不依赖 numpy(纯 PIL)。不如 rembg 精细,但对纯白底、主体对比强的产品图够用。

用法:
    .\.venv\Scripts\python.exe scripts\whitebg_to_rgba.py 输入.png [-o 输出.png] [--thresh 40]
"""
from __future__ import annotations

import argparse
import sys
from pathlib import Path

from PIL import Image, ImageDraw

# 产品里不可能出现的 key 色,floodfill 先把外部白染成它,再统一转透明
_KEY = (255, 0, 255)


def remove_white_bg(src: Path, dst: Path, thresh: int = 40) -> tuple[int, int, float]:
    img = Image.open(src).convert("RGB")
    w, h = img.size

    # 沿四边多点种子,确保不规则白底各处都被填到
    seeds = [
        (0, 0), (w - 1, 0), (0, h - 1), (w - 1, h - 1),
        (w // 2, 0), (w // 2, h - 1), (0, h // 2), (w - 1, h // 2),
        (w // 4, 0), (3 * w // 4, 0),
    ]
    for s in seeds:
        ImageDraw.floodfill(img, s, _KEY, thresh=thresh)

    rgba = img.convert("RGBA")
    px = list(rgba.getdata())
    out = [(255, 255, 255, 0) if (r, g, b) == _KEY else (r, g, b, 255) for (r, g, b, _a) in px]
    rgba.putdata(out)
    rgba.save(dst, format="PNG")

    transparent_ratio = sum(1 for p in out if p[3] == 0) / (w * h)
    return w, h, transparent_ratio


def main() -> int:
    parser = argparse.ArgumentParser(description="白底产品图去背成透明 RGBA(flood-fill)")
    parser.add_argument("src", help="输入白底产品图")
    parser.add_argument("-o", "--out", help="输出 RGBA PNG(默认 <src>_rgba.png)")
    parser.add_argument("--thresh", type=int, default=40, help="白底容差(越大吃掉越多近白,默认 40)")
    args = parser.parse_args()

    src = Path(args.src)
    if not src.is_file():
        print(f"[ERR] 输入不存在: {src}")
        return 2
    dst = Path(args.out) if args.out else src.with_name(src.stem + "_rgba.png")

    w, h, ratio = remove_white_bg(src, dst, thresh=args.thresh)
    print(f"[OK] {src.name} ({w}x{h}) → {dst}")
    print(f"[OK] 透明像素占比 {ratio:.1%}  (太低=没去净,太高=吃进产品,正常约 30-65%)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
