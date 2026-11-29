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
    # Lazy: el engine se crea en el primer uso y no al importar el módulo, así
    # importar la app (por ejemplo en tests) no exige tener la base configurada.
    return create_async_engine(get_settings().database_url, pool_pre_ping=True)


@lru_cache
def get_sessionmaker() -> async_sessionmaker[AsyncSession]:
    # expire_on_commit=False: después del commit los atributos siguen cargados.
    # En async es necesario, porque acceder a un atributo expirado dispararía una
    # query implícita (lazy) y eso no está permitido fuera de un `await`.
    return async_sessionmaker(get_engine(), expire_on_commit=False)


async def get_session() -> AsyncIterator[AsyncSession]:
    """Dependencia de FastAPI: una sesión por request, que se cierra al terminar."""
    async with get_sessionmaker()() as session:
        yield session
