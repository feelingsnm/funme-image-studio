"""建表 · 幂等

用法:
    .\.venv\Scripts\python.exe scripts\init_db.py
"""
from __future__ import annotations

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from sqlalchemy import inspect

from app.db import Base, engine
from app.db_models import GenerationRecord  # noqa: F401 · register ORM


def main() -> int:
    print(f"[INFO] database: {engine.url}")
    Base.metadata.create_all(engine)
    insp = inspect(engine)
    tables = insp.get_table_names()
    print(f"[OK]  tables: {tables}")
    for t in tables:
        cols = [c["name"] for c in insp.get_columns(t)]
        print(f"  · {t}: {cols}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
