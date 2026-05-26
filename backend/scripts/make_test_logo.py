"""造一个特征明显的测试商标(深色圆 badge + FUNME 白字,透明背景)

用于验证 logo 叠加:特征越明显,越容易判断模型是「原样叠加」还是「重绘」。
真实验证时换成品牌真 logo 即可。
"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

OUT = Path(__file__).resolve().parent.parent / "output" / "probe" / "test_logo.png"


def load_font(size: int) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    for name in ("arialbd.ttf", "arial.ttf", "segoeuib.ttf", "segoeui.ttf"):
        try:
            return ImageFont.truetype(name, size)
        except OSError:
            continue
    return ImageFont.load_default()


def main() -> None:
    OUT.parent.mkdir(parents=True, exist_ok=True)
    W = H = 480
    img = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    white = (255, 255, 255, 255)

    # 深色圆 badge(半透明深底 + 白描边),叠在任何海报上都显眼
    d.ellipse([24, 24, W - 24, H - 24], fill=(18, 20, 30, 235), outline=white, width=12)
    d.text((W // 2, H // 2 - 18), "FUNME", font=load_font(104), fill=white, anchor="mm")
    d.text((W // 2, H // 2 + 64), "STAY COOL", font=load_font(36), fill=(255, 210, 120, 255), anchor="mm")

    img.save(OUT)
    print(f"[OK] test logo -> {OUT}")


if __name__ == "__main__":
    main()
