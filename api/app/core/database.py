from collections.abc import AsyncIterator
from functools import lru_cache

from sqlalchemy.ext.asyncio import (
    AsyncEngine,
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)

from app.core.config import get_settings


@lru_cache
def get_engine() -> AsyncEngine:
    # Lazy: the engine is created on first use, not at import time, so importing
    # the app (in tests, for example) doesn't require a configured database.
    return create_async_engine(get_settings().database_url, pool_pre_ping=True)


@lru_cache
def get_sessionmaker() -> async_sessionmaker[AsyncSession]:
    # expire_on_commit=False: attributes stay loaded after commit.
    # In async this is required, because accessing an expired attribute would fire
    # an implicit (lazy) query, which isn't allowed outside an `await`.
    return async_sessionmaker(get_engine(), expire_on_commit=False)


async def get_session() -> AsyncIterator[AsyncSession]:
    """FastAPI dependency: one session per request, closed when it finishes."""
    async with get_sessionmaker()() as session:
        yield session
