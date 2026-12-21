"""Transactions across real, separate connections.

The other integration tests share ONE session between the test and the app, so they can't
tell flushed data from committed data. Here every request gets its own session, as in
production, and data is really committed (and deleted afterwards).
"""

import asyncio
from datetime import UTC, datetime
from types import SimpleNamespace

import httpx
import pytest
from sqlalchemy import select, text

from app.core.deps import get_event_publisher
from app.integrations.clock import SystemClock
from app.main import app
from app.models import ApplicationStatus, JobApplication, Note, OutboxEvent, User
from app.models.interview import Interview, InterviewStatus
from app.repositories.interview_repository import InterviewRepository
from app.repositories.job_application_repository import JobApplicationRepository
from app.repositories.outbox_repository import OutboxRepository
from app.repositories.user_repository import UserRepository
from app.schemas.interview import InterviewCreate, InterviewUpdate
from app.schemas.job_application import JobApplicationUpdate
from app.services.exceptions import ApplicationClosedError, InvalidStatusTransitionError
from app.services.interview_service import InterviewService
from app.services.job_application_service import JobApplicationService
from tests.integration.conftest import FakeEventPublisher, register_and_login

NEW_APPLICATION = {"company": "Acme", "position": "Backend Engineer"}
TIMEOUT_SECONDS = 5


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


def make_service(session, uow, publisher=None) -> JobApplicationService:
    return JobApplicationService(
        JobApplicationRepository(session),
        InterviewRepository(session),
        uow,
        publisher or NullPublisher(),
        SystemClock(),
    )


class FailingUnitOfWork:
    async def commit(self) -> None:
        raise RuntimeError("database down")


async def outbox_types(sessions) -> list[str]:
    async with sessions() as other:
        rows = await other.scalars(select(OutboxEvent).order_by(OutboxEvent.id))
        return [row.payload["type"] for row in rows]


# --- Outbox: the Event is saved with the change, or not at all ---


async def test_a_request_saves_its_event_in_the_outbox(real_client, sessions):
    # Through HTTP, with the real publisher: checks that deps.py gives the outbox the same
    # session the service commits. With another session, the row would never be saved.
    app.dependency_overrides.pop(get_event_publisher)
    headers = await register_and_login(real_client)

    await create_application(real_client, headers)

    assert await outbox_types(sessions) == ["application.created"]


async def test_a_failed_commit_saves_neither_the_change_nor_its_event(sessions, application):
    with pytest.raises(RuntimeError):
        async with sessions() as session:
            await make_service(session, FailingUnitOfWork(), OutboxRepository(session)).update(
                application.owner,
                application.id,
                JobApplicationUpdate(status=ApplicationStatus.INTERVIEWING),
            )

    assert await stored(sessions, JobApplication.status) == [(ApplicationStatus.APPLIED,)]
    assert await outbox_types(sessions) == []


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


# --- Interviews ---

DATE = datetime(2026, 12, 10, 18, 0, tzinfo=UTC)
NEW_INTERVIEW = InterviewCreate(scheduled_at=DATE)


def make_interview_service(session, uow=None, publisher=None) -> InterviewService:
    return InterviewService(
        InterviewRepository(session),
        JobApplicationRepository(session),
        uow or session,
        publisher or NullPublisher(),
    )


@pytest.fixture
async def application(sessions):
    async with sessions() as setup:
        owner = await UserRepository(setup).create(
            email="ana@example.com", hashed_password="hash", full_name=None
        )
        application = await JobApplicationRepository(setup).create(
            owner_id=owner.id, company="Acme", position="Dev", status=ApplicationStatus.APPLIED
        )
        await setup.commit()
    return SimpleNamespace(id=application.id, owner=owner)


async def stored(sessions, *columns):
    async with sessions() as other:
        return (await other.execute(select(*columns))).all()


async def run_second_while_first_is_committing(sessions, paused, first, second):
    """Returns what each one returned or raised. `second` starts with `first` uncommitted."""
    async with asyncio.timeout(TIMEOUT_SECONDS):
        first_task = asyncio.create_task(first)
        await paused.reached.wait()
        second_task = asyncio.create_task(second)
        await wait_until_a_connection_is_blocked(sessions)
        paused.release.set()
        return await asyncio.gather(first_task, second_task, return_exceptions=True)


async def test_scheduling_saves_the_interview_the_status_and_the_event_together(
    sessions, application
):
    async with sessions() as session:
        await make_interview_service(session, publisher=OutboxRepository(session)).create(
            application.owner, application.id, NEW_INTERVIEW
        )

    assert await stored(sessions, Interview.scheduled_at) == [(DATE,)]
    assert await stored(sessions, JobApplication.status) == [(ApplicationStatus.INTERVIEWING,)]
    assert await outbox_types(sessions) == ["application.status_changed"]


async def test_scheduling_saves_nothing_if_it_fails_before_the_commit(sessions, application):
    with pytest.raises(RuntimeError):
        async with sessions() as session:
            await make_interview_service(
                session, FailingUnitOfWork(), OutboxRepository(session)
            ).create(application.owner, application.id, NEW_INTERVIEW)

    assert await stored(sessions, Interview.id) == []
    assert await stored(sessions, JobApplication.status) == [(ApplicationStatus.APPLIED,)]
    assert await outbox_types(sessions) == []


async def test_updated_interview_is_visible_to_other_connections(sessions, application):
    async with sessions() as session:
        service = make_interview_service(session)
        created = await service.create(application.owner, application.id, NEW_INTERVIEW)
        await service.update(
            application.owner,
            application.id,
            created.interview.id,
            InterviewUpdate(status=InterviewStatus.COMPLETED),
        )

    assert await stored(sessions, Interview.status) == [(InterviewStatus.COMPLETED,)]


async def test_interview_requests_are_visible_to_other_connections(real_client, sessions):
    # Through HTTP: checks that deps.py gives the service the session that really commits.
    headers = await register_and_login(real_client)
    application_id = await create_application(real_client, headers)
    url = f"/applications/{application_id}/interviews"

    created = await real_client.post(url, json={"scheduled_at": DATE.isoformat()}, headers=headers)
    await real_client.patch(
        f"{url}/{created.json()['id']}", json={"status": "completed"}, headers=headers
    )

    assert await stored(sessions, Interview.status) == [(InterviewStatus.COMPLETED,)]


async def test_cannot_schedule_in_an_application_that_is_being_closed(sessions, application):
    async with sessions() as session_a, sessions() as session_b:
        paused = PausedUnitOfWork(session_a)
        _, second = await run_second_while_first_is_committing(
            sessions,
            paused,
            make_service(session_a, paused).update(
                application.owner,
                application.id,
                JobApplicationUpdate(status=ApplicationStatus.REJECTED),
            ),
            make_interview_service(session_b).create(
                application.owner, application.id, NEW_INTERVIEW
            ),
        )

    assert isinstance(second, ApplicationClosedError)
    assert await stored(sessions, Interview.id) == []


async def test_concurrent_first_interviews_announce_the_status_change_once(sessions, application):
    publisher = FakeEventPublisher()
    async with sessions() as session_a, sessions() as session_b:
        paused = PausedUnitOfWork(session_a)
        results = await run_second_while_first_is_committing(
            sessions,
            paused,
            make_interview_service(session_a, paused, publisher).create(
                application.owner, application.id, NEW_INTERVIEW
            ),
            make_interview_service(session_b, publisher=publisher).create(
                application.owner, application.id, NEW_INTERVIEW
            ),
        )

    assert [type(result.interview) for result in results] == [Interview, Interview]
    assert len(publisher.events) == 1


async def test_concurrent_interview_changes_are_validated_one_after_the_other(
    sessions, application
):
    # Both start from `scheduled`. Whoever arrives second must see `completed`.
    async with sessions() as setup:
        interview = (
            await make_interview_service(setup).create(
                application.owner, application.id, NEW_INTERVIEW
            )
        ).interview

    def change_to(status):
        return (
            application.owner,
            application.id,
            interview.id,
            InterviewUpdate(status=status),
        )

    async with sessions() as session_a, sessions() as session_b:
        paused = PausedUnitOfWork(session_a)
        _, second = await run_second_while_first_is_committing(
            sessions,
            paused,
            make_interview_service(session_a, paused).update(*change_to(InterviewStatus.COMPLETED)),
            make_interview_service(session_b).update(*change_to(InterviewStatus.CANCELLED)),
        )

    assert isinstance(second, InvalidStatusTransitionError)
    assert await stored(sessions, Interview.status) == [(InterviewStatus.COMPLETED,)]


# --- Notes ---


async def test_note_requests_are_visible_to_other_connections(real_client, sessions):
    # A forgotten commit would pass every API test (they share one session): not this one.
    headers = await register_and_login(real_client)
    url = f"/applications/{await create_application(real_client, headers)}/notes"

    created = await real_client.post(url, json={"body": "First call"}, headers=headers)
    await real_client.patch(
        f"{url}/{created.json()['id']}", json={"body": "Second call"}, headers=headers
    )
    assert await stored(sessions, Note.body) == [("Second call",)]

    await real_client.delete(f"{url}/{created.json()['id']}", headers=headers)
    assert await stored(sessions, Note.id) == []
