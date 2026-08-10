"""验证 OPENAI_API_KEY 是否可用 · 用最便宜的 gpt-4o-mini 调一次 (~$0.0001)

用法:
    .\.venv\Scripts\python.exe scripts\check_api_key.py
"""
from __future__ import annotations

import sys
from pathlib import Path

# 让 scripts/ 能 import app/
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import litellm
from app.config import settings


def main() -> int:
    key = settings.openai_api_key
    if not key or key == "sk-xxx":
        print("[FAIL] backend/.env 里 OPENAI_API_KEY 没填,或还是占位 sk-xxx")
        return 1
    print("[INFO] OPENAI_API_KEY is configured; validating access without logging it.")
    print("[INFO] 调一次 gpt-4o-mini 验证 key 能通 (~$0.0001) ...")

    try:
        resp = litellm.completion(
            model="gpt-4o-mini",
            messages=[{"role": "user", "content": "Say 'ok' in one word."}],
            max_tokens=5,
            api_key=key,
        )
    except Exception as e:
        print(f"[FAIL] API validation request failed: {type(e).__name__}")
        return 1

    answer = resp.choices[0].message.content
    usage = resp.usage
    print(f"[OK]  model={resp.model}")
    print(f"[OK]  reply: {answer!r}")
    print(f"[OK]  tokens: prompt={usage.prompt_tokens} completion={usage.completion_tokens}")
    print(f"[OK]  cost ≈ ${(getattr(resp, '_hidden_params', {}).get('response_cost') or 0):.6f}")
    print()
    print("[OK]  Key 验证通过,可以进 T2.2 真出图")
    return 0


if __name__ == "__main__":
    sys.exit(main())
