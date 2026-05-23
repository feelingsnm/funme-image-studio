"""SQLAlchemy engine + session

v1a 阶段:SQLite 单文件(funme.db),无团队/品牌隔离
v2 阶段(团队多品牌):同一套 ORM 加 team_id / brand_id 列即可,不破坏 schema
v3 阶段(SaaS):切 Postgres,DATABASE_URL 改环境变量即可
"""
from __future__ import annotations

from contextlib import contextmanager
from typing import Iterator

from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from app.config import settings


class Base(DeclarativeBase):
    pass


# SQLite 在多线程 (FastAPI + asyncio.to_thread) 下需要 check_same_thread=False
_connect_args = {"check_same_thread": False} if settings.database_url.startswith("sqlite") else {}

engine = create_engine(
    settings.database_url,
    connect_args=_connect_args,
    echo=False,
    future=True,
)

SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False, future=True)


@contextmanager
def session_scope() -> Iterator[Session]:
    """脚本 / 短任务用:with session_scope() as s: ..."""
    s = SessionLocal()
    try:
        yield s
        s.commit()
    except Exception:
        s.rollback()
        raise
    finally:
        s.close()


def get_session() -> Iterator[Session]:
    """FastAPI Depends 用"""
    s = SessionLocal()
    try:
        yield s
    finally:
        s.close()
