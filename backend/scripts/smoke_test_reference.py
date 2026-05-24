"""参考图 GPT-4V 识别 · 真 API smoke 测试(T3.1 验收用)

用法:
    .\.venv\Scripts\python.exe scripts\smoke_test_reference.py <图片路径> [更多图片...]

对每张图调一次 GPT-4V,打印 referenceType / confidence / 关键字段。
验收(对齐 tasks.md T3.1 / T3.4):
    - 5 类不同的图 → referenceType 识别准确率 ≥ 80%
    - confidence < 0.6 时前端会提示用户检查

注意:此脚本会真发 vision API 请求(单图约 $0.01),需 .env 配 OPENAI_API_KEY。
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

# 允许从 backend/ 根目录直接跑
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app.config import settings  # noqa: E402
from app.reference_analyzer import analyze_reference_image, mime_for_ext  # noqa: E402


def main() -> int:
    paths = sys.argv[1:]
    if not paths:
        print("用法: python scripts/smoke_test_reference.py <图片路径> [更多...]")
        return 2
    if not settings.openai_api_key:
        print("[ERROR] OPENAI_API_KEY 未配置(检查 backend/.env)")
        return 2

    print(f"[INFO] vision_model={settings.vision_model}\n")

    for p in paths:
        path = Path(p)
        if not path.is_file():
            print(f"[SKIP] 文件不存在: {p}")
            continue
        raw = path.read_bytes()
        ext = path.suffix.lower()
        try:
            lock, conf = analyze_reference_image(
                raw,
                mime=mime_for_ext(ext),
                image_url=f"/output/uploads/{path.name}",
            )
        except Exception as e:  # noqa: BLE001
            print(f"[FAIL] {path.name}: {type(e).__name__}: {e}\n")
            continue

        flag = "  ⚠ 低置信(<0.6,UI 会提示)" if conf < 0.6 else ""
        print(f"=== {path.name} ===")
        print(f"  referenceType : {lock.reference_type}  (confidence={conf:.2f}){flag}")
        print(f"  freeform      : {lock.freeform_description}")
        print(f"  preserved     : {lock.preserved_subject}")
        print(f"  forbidden     : {lock.forbidden_changes}")
        # 只打印当前类型的专属字段
        extras = lock.model_dump(
            by_alias=True,
            exclude_none=True,
            include={
                "product_type", "color_scheme", "logo_text", "screen_text",
                "scene_type", "lighting_mood", "color_palette", "style_hint",
                "subject_type", "age_range", "gender", "outfit", "key_features",
                "era", "damage_type", "restoration_hints",
            },
        )
        extras = {k: v for k, v in extras.items() if v not in ("", [], None)}
        if extras:
            print(f"  type-fields   : {json.dumps(extras, ensure_ascii=False)}")
        print()

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
