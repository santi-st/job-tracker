"""Transactions across real, separate connections.

The other integration tests share ONE session between the test and the app, so they can't
tell flushed data from committed data. Here every request gets its own session, as in
production, and data is really committed (and deleted afterwards).
"""

import asyncio

import httpx
import pytest
from sqlalchemy import delete, select, text
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine
from sqlalchemy.pool import NullPool

from app.core.database import get_session
from app.main import app
from app.models import ApplicationStatus, JobApplication, User
from app.repositories.job_application_repository import JobApplicationRepository
from app.repositories.user_repository import UserRepository
from app.schemas.job_application import JobApplicationUpdate
from app.services.exceptions import InvalidStatusTransitionError
from app.services.job_application_service import JobApplicationService
from tests.integration.conftest import _test_database_url, register_and_login

NEW_APPLICATION = {"company": "Acme", "position": "Backend Engineer"}
TIMEOUT_SECONDS = 5


@pytest.fixture
async def sessions():
    engine = create_async_engine(_test_database_url(), poolclass=NullPool)
    yield async_sessionmaker(engine, expire_on_commit=False)
    async with engine.begin() as connection:
        await connection.execute(delete(User))  # cascades to everything they own
    await engine.dispose()


@pytest.fixture
async def real_client(client, sessions):
    async def new_session_per_request():
        async with sessions() as session:
            yield session

    # `client` clears the overrides when it finishes.
    app.dependency_overrides[get_session] = new_session_per_request
    return client


async def create_application(client: httpx.AsyncClient, headers) -> int:
    response = await client.post("/applications", json=NEW_APPLICATION, headers=headers)
    return response.json()["id"]


async def test_registered_user_is_visible_to_other_connections(real_client, sessions):
    await real_client.post(
        "/auth/register", json={"email": "ana@example.com", "password": "s3cret-pass"}
    )

    async with sessions() as other:
        assert await other.scalar(select(User.email)) == "ana@example.com"


async def test_created_application_is_visible_to_other_connections(real_client, sessions):
    headers = await register_and_login(real_client)

    application_id = await create_application(real_client, headers)

    async with sessions() as other:
        assert await other.scalar(select(JobApplication.id)) == application_id


async def test_updated_application_is_visible_to_other_connections(real_client, sessions):
    headers = await register_and_login(real_client)
    application_id = await create_application(real_client, headers)

    await real_client.patch(
        f"/applications/{application_id}", json={"company": "Globex"}, headers=headers
    )

    async with sessions() as other:
        assert await other.scalar(select(JobApplication.company)) == "Globex"


async def test_deleted_application_is_gone_for_other_connections(real_client, sessions):
    headers = await register_and_login(real_client)
    application_id = await create_application(real_client, headers)

    await real_client.delete(f"/applications/{application_id}", headers=headers)

    async with sessions() as other:
        assert await other.scalar(select(JobApplication.id)) is None


async def test_concurrent_registrations_of_the_same_email_give_one_409(real_client):
    body = {"email": "ana@example.com", "password": "s3cret-pass"}

    responses = await asyncio.gather(
        real_client.post("/auth/register", json=body),
        real_client.post("/auth/register", json=body),
    )

    assert sorted(response.status_code for response in responses) == [201, 409]


class PausedUnitOfWork:
    """Stops right before committing, to hold a transaction open at a known point."""

    def __init__(self, session) -> None:
        self._session = session
        self.reached = asyncio.Event()
        self.release = asyncio.Event()

    async def commit(self) -> None:
        self.reached.set()
        await self.release.wait()
        await self._session.commit()


class NullPublisher:
    def publish(self, event) -> None:
        pass


def make_service(session, uow) -> JobApplicationService:
    return JobApplicationService(JobApplicationRepository(session), uow, NullPublisher())


async def wait_until_a_connection_is_blocked(sessions) -> None:
    query = text(
        "SELECT count(*) FROM pg_stat_activity "
        "WHERE datname = current_database() AND wait_event_type = 'Lock'"
    )
    async with sessions() as observer:
        while await observer.scalar(query) == 0:
            # pg_stat_activity is a snapshot per transaction: end it to see fresh data.
            await observer.rollback()
            await asyncio.sleep(0.02)


async def test_concurrent_transitions_are_validated_one_after_the_other(sessions):
    # Both start from `offer`. Whoever arrives second must see `accepted` (final).
    async with sessions() as setup:
        owner = await UserRepository(setup).create(
            email="ana@example.com", hashed_password="hash", full_name=None
        )
        application = await JobApplicationRepository(setup).create(
            owner_id=owner.id, company="Acme", position="Dev", status=ApplicationStatus.OFFER
        )
        await setup.commit()

    async with sessions() as session_a, sessions() as session_b:
        paused = PausedUnitOfWork(session_a)
        accept = JobApplicationUpdate(status=ApplicationStatus.ACCEPTED)
        reject = JobApplicationUpdate(status=ApplicationStatus.REJECTED)

        async with asyncio.timeout(TIMEOUT_SECONDS):
            first = asyncio.create_task(
                make_service(session_a, paused).update(owner, application.id, accept)
            )
            await paused.reached.wait()
            second = asyncio.create_task(
                make_service(session_b, session_b).update(owner, application.id, reject)
            )
            await wait_until_a_connection_is_blocked(sessions)
            paused.release.set()
            await first
            with pytest.raises(InvalidStatusTransitionError):
                await second
