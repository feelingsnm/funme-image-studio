r"""端到端 smoke · 真打 POST /api/generate(TestClient 进程内,走完整 router + 真 litellm)

验证「换模型」改动后整条链路通:multipart 上传 → compile → generate_batch →
image_edit(gpt-image-2 自动 high fidelity,不传 input_fidelity)→ 落库 → 返回。

⚠️ 真扣费:默认 n=1 ≈ 一次 image_edit + 一次 critique 无(端点不评判)。

用法:
  .\.venv\Scripts\python.exe scripts\smoke_generate_endpoint.py ^
      --product output\uploads\4a28006d037d46ca99b804f6a2b26dd4.png
"""
from __future__ import annotations

import argparse
import json
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

try:
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")  # type: ignore[union-attr]
except Exception:  # noqa: BLE001
    pass

from fastapi.testclient import TestClient

from app.config import settings
from app.main import app

_FIXTURE = Path(__file__).resolve().parent.parent / "tests/fixtures/compiler/product_hero.input.json"


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--product", required=True, help="参考产品图(multipart referenceImage)")
    ap.add_argument("--n", type=int, default=1, help="生成几张(默认 1 省钱)")
    args = ap.parse_args()

    prod = Path(args.product)
    if not prod.is_file():
        print(f"[ERR] 产品图不存在: {prod}")
        return 2

    selection = json.loads(_FIXTURE.read_text(encoding="utf-8"))
    selection["advanced"]["n"] = args.n
    payload = {"mode": "generate", "selection": selection}

    print(f"[INFO] image_model(settings) = {settings.image_model}")
    print(f"[INFO] product = {prod.name}  n = {args.n}  aspect = {selection['aspect']}")
    print()

    client = TestClient(app)
    t0 = time.perf_counter()
    resp = client.post(
        "/api/generate",
        data={"payload": json.dumps(payload)},
        files={"referenceImage": (prod.name, prod.read_bytes(), "image/png")},
    )
    dt = time.perf_counter() - t0

    print(f"[INFO] HTTP {resp.status_code}  {dt:.1f}s")
    if resp.status_code != 200:
        print(resp.text[:2000])
        return 1

    body = resp.json()
    imgs = body.get("images", [])
    print(f"[OK] images={len(imgs)}  costUsd=${body.get('costUsd', 0):.4f}  "
          f"elapsed={body.get('elapsedSeconds', 0):.1f}s")
    for im in imgs:
        print(f"     - {im.get('url')}  seed={im.get('seed')}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
