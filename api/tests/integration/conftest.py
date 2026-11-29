"""Fixtures de integración: Postgres real (la base `jobtracker_test` del compose).

Cada test corre dentro de una transacción que se revierte al final, así los
tests no se ven entre sí y no hace falta limpiar tablas a mano.
"""

import asyncio
from collections.abc import AsyncIterator

import httpx
import pytest
from sqlalchemy.ext.asyncio import AsyncSession, create_async_engine
from sqlalchemy.pool import NullPool

from app.core.config import get_settings
from app.core.database import get_session
from app.core.deps import get_event_publisher
from app.main import app
from app.models import Base
from app.schemas.events import Event


def _test_database_url() -> str:
    url = get_settings().test_database_url
    if not url:
        pytest.skip("TEST_DATABASE_URL no está configurada (correr vía docker compose)")
    return url


async def _reset_schema(url: str) -> None:
    engine = create_async_engine(url, poolclass=NullPool)
    async with engine.begin() as connection:
        await connection.run_sync(Base.metadata.drop_all)
        await connection.run_sync(Base.metadata.create_all)
    await engine.dispose()


@pytest.fixture(scope="session", autouse=True)
def _schema() -> None:
    # Fixture sync con su propio event loop: se crea el esquema una vez por corrida.
    asyncio.run(_reset_schema(_test_database_url()))


@pytest.fixture
async def session() -> AsyncIterator[AsyncSession]:
    engine = create_async_engine(_test_database_url(), poolclass=NullPool)
    async with engine.connect() as connection:
        transaction = await connection.begin()
        # create_savepoint: los commit() del código bajo test se convierten en
        # SAVEPOINTs dentro de la transacción externa, que al final se revierte.
        test_session = AsyncSession(
            bind=connection, expire_on_commit=False, join_transaction_mode="create_savepoint"
        )
        try:
            yield test_session
        finally:
            await test_session.close()
            await transaction.rollback()
    await engine.dispose()


class FakeEventPublisher:
    """Doble del puerto EventPublisher: registra lo publicado en vez de mandarlo."""

    def __init__(self) -> None:
        self.events: list[Event] = []

    def publish(self, event: Event) -> None:
        self.events.append(event)


@pytest.fixture
def published_events() -> FakeEventPublisher:
    return FakeEventPublisher()


@pytest.fixture
async def client(
    session: AsyncSession, published_events: FakeEventPublisher
) -> AsyncIterator[httpx.AsyncClient]:
    async def override_session() -> AsyncIterator[AsyncSession]:
        yield session

    app.dependency_overrides[get_session] = override_session
    app.dependency_overrides[get_event_publisher] = lambda: published_events
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://test") as http_client:
        yield http_client
    app.dependency_overrides.clear()


async def register_and_login(
    client: httpx.AsyncClient, email: str = "ana@example.com", password: str = "s3cret-pass"
) -> dict[str, str]:
    """Registra un Usuario y devuelve los headers con su token."""
    await client.post("/auth/register", json={"email": email, "password": password})
    response = await client.post("/auth/login", data={"username": email, "password": password})
    return {"Authorization": f"Bearer {response.json()['access_token']}"}
