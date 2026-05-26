"""端到端 smoke · POST /api/poster/generate(TestClient · 真出图)

⚠️ 真扣费 · gpt-image-2 单图 ~$0.03 / ~90s
验证:multipart 解析 + compile_poster + generate_batch 多图(产品+logo) + 落库 + 响应序列化。
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from fastapi.testclient import TestClient

from app.db import session_scope
from app.db_models import GenerationRecord
from app.main import app

PRODUCT = Path(r"C:\Users\feelingsnm\Desktop\生图资料库\风格1\产品参考图.png")
LOGO = Path(__file__).resolve().parent.parent / "output" / "probe" / "test_logo.png"

SELECTION = {
    "format": "16:9",
    "scene": "a vibrant Coachella music festival at golden-hour sunset with a big crowd, palm trees, a stage and a ferris wheel",
    "withPerson": False,
    "headline": "POWERFUL WIND.",
    "subheadline": "Stay Cool. Stay Wild.",
    "badge": "COACHELLA READY",
    "logoEnabled": True,
    "logoCorner": "tr",
    "features": [
        {"title": "POWERFUL AIRFLOW", "sub": "Oversized blades"},
        {"title": "10000mAh BATTERY", "sub": "53H runtime"},
        {"title": "4 SPEEDS", "sub": "Custom cool"},
        {"title": "POWER BANK", "sub": "On the go"},
    ],
}


def main() -> int:
    if not PRODUCT.exists():
        print(f"[FAIL] product not found: {PRODUCT}")
        return 1
    if not LOGO.exists():
        print(f"[FAIL] logo not found (先跑 make_test_logo.py): {LOGO}")
        return 1

    client = TestClient(app)
    files = {
        "productImage": ("product.png", PRODUCT.read_bytes(), "image/png"),
        "logoImage": ("logo.png", LOGO.read_bytes(), "image/png"),
    }
    data = {"payload": json.dumps({"selection": SELECTION})}

    print("[INFO] POST /api/poster/generate (real gpt-image-2, ~90s) ...")
    resp = client.post("/api/poster/generate", files=files, data=data)
    print(f"[INFO] status={resp.status_code}")
    if resp.status_code != 200:
        print("[FAIL]", resp.text)
        return 1

    body = resp.json()
    print(f"[OK] requestId={body['requestId']}")
    print(f"[OK] cost=${body['costUsd']:.4f}  elapsed={body['elapsedSeconds']:.1f}s")
    print(f"[OK] images={[i['url'] for i in body['images']]}")
    print(f"[OK] prompt_head={body['compiled']['finalPrompt'][:120]}...")

    rid = body["requestId"]
    with session_scope() as s:
        rec = s.get(GenerationRecord, rid)
        if rec is None:
            print("[FAIL] DB record not found")
            return 1
        print(f"[OK] DB: type={rec.record_type} model={rec.model} images={len(rec.images_json)} ref={rec.reference_image_url}")

    print("[DONE] poster endpoint end-to-end OK")
    return 0


if __name__ == "__main__":
    sys.exit(main())
