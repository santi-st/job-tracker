"""Integration fixtures: real Postgres (the compose `jobtracker_test` database).

Each test runs inside a transaction that is rolled back at the end, so tests
don't see each other and there's no need to clean tables by hand.
"""

import asyncio
import json
from collections.abc import AsyncIterator

import httpx
import pytest
from sqlalchemy import delete
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.pool import NullPool

from app.core.config import get_settings
from app.core.database import get_session
from app.core.deps import get_event_publisher
from app.integrations.notifier_client import NotifierClient
from app.main import app
from app.models import Base, OutboxEvent, User
from app.schemas.events import Event


def _test_database_url() -> str:
    url = get_settings().test_database_url
    if not url:
        pytest.skip("TEST_DATABASE_URL is not set (run via docker compose)")
    return url


async def _reset_schema(url: str) -> None:
    engine = create_async_engine(url, poolclass=NullPool)
    async with engine.begin() as connection:
        await connection.run_sync(Base.metadata.drop_all)
        await connection.run_sync(Base.metadata.create_all)
    await engine.dispose()


@pytest.fixture(scope="session", autouse=True)
def _schema() -> None:
    # Sync fixture with its own event loop: the schema is created once per run.
    asyncio.run(_reset_schema(_test_database_url()))


@pytest.fixture
async def session() -> AsyncIterator[AsyncSession]:
    engine = create_async_engine(_test_database_url(), poolclass=NullPool)
    async with engine.connect() as connection:
        transaction = await connection.begin()
        # create_savepoint: commit() calls in the code under test become
        # SAVEPOINTs inside the outer transaction, which is rolled back at the end.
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
    """Test double for the EventPublisher port: records what's published instead of sending it."""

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


@pytest.fixture
async def sessions() -> AsyncIterator[async_sessionmaker[AsyncSession]]:
    """Sessions that really commit, each on its own connection (as in production).

    For what a single rolled-back transaction can't show: commits seen by other
    connections, locks, the worker. Everything is deleted afterwards.
    """
    engine = create_async_engine(_test_database_url(), poolclass=NullPool)
    yield async_sessionmaker(engine, expire_on_commit=False)
    async with engine.begin() as connection:
        await connection.execute(delete(User))  # cascades to everything they own
        await connection.execute(delete(OutboxEvent))  # owned by nobody
    await engine.dispose()


@pytest.fixture
async def real_client(client, sessions) -> httpx.AsyncClient:
    """`client`, but every request gets its own session from `sessions` and commits."""

    async def new_session_per_request() -> AsyncIterator[AsyncSession]:
        async with sessions() as session:
            yield session

    # `client` clears the overrides when it finishes.
    app.dependency_overrides[get_session] = new_session_per_request
    return client


async def register_and_login(
    client: httpx.AsyncClient, email: str = "ana@example.com", password: str = "s3cret-pass"
) -> dict[str, str]:
    """Registers a User and returns the headers with their token."""
    await client.post("/auth/register", json={"email": email, "password": password})
    response = await client.post("/auth/login", data={"username": email, "password": password})
    return {"Authorization": f"Bearer {response.json()['access_token']}"}


# --- The real notifier container (end-to-end flows) ---


class RecordingTransport(httpx.AsyncBaseTransport):
    """Sends for real, and keeps what went out and what came back."""

    def __init__(self) -> None:
        self._real = httpx.AsyncHTTPTransport()
        self.sent: list[tuple[dict, httpx.Response]] = []

    async def handle_async_request(self, request: httpx.Request) -> httpx.Response:
        response = await self._real.handle_async_request(request)
        await response.aread()
        self.sent.append((json.loads(request.content), response))
        return response

    async def aclose(self) -> None:
        await self._real.aclose()


@pytest.fixture
async def notifier() -> RecordingTransport:
    settings = get_settings()
    try:
        async with httpx.AsyncClient(base_url=settings.notifier_url, timeout=2) as client:
            await client.get("/health")
    except httpx.HTTPError:
        pytest.skip(f"The notifier isn't reachable at {settings.notifier_url}")
    return RecordingTransport()


@pytest.fixture
def sender(notifier) -> NotifierClient:
    settings = get_settings()
    return NotifierClient(
        base_url=settings.notifier_url,
        internal_token=settings.internal_token,
        timeout_seconds=settings.notifier_timeout_seconds,
        transport=notifier,
    )
