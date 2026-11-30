from datetime import UTC, datetime, timedelta

import pytest
from sqlalchemy import func, select

from app.models.interview import Interview
from app.models.job_application import ApplicationStatus
from app.repositories.interview_repository import InterviewRepository
from app.repositories.job_application_repository import JobApplicationRepository
from app.repositories.user_repository import UserRepository

BASE_DATE = datetime(2026, 12, 1, 15, 0, tzinfo=UTC)


@pytest.fixture
async def owner(session):
    return await UserRepository(session).create(
        email="ana@example.com", hashed_password="hash", full_name=None
    )


@pytest.fixture
async def stranger(session):
    return await UserRepository(session).create(
        email="otro@example.com", hashed_password="hash", full_name=None
    )


@pytest.fixture
async def application(session, owner):
    return await create_application(session, owner)


@pytest.fixture
def repo(session) -> InterviewRepository:
    return InterviewRepository(session)


async def create_application(session, owner):
    return await JobApplicationRepository(session).create(
        owner_id=owner.id, company="Acme", position="Dev", status=ApplicationStatus.APPLIED
    )


async def add_interview(session, application, *, days=0, **fields):
    # Straight through the session: the repository has no `create` yet.
    interview = Interview(
        application_id=application.id, scheduled_at=BASE_DATE + timedelta(days=days), **fields
    )
    session.add(interview)
    await session.flush()
    return interview


async def test_get_for_owner_returns_owned_interview(repo, session, owner, application):
    interview = await add_interview(session, application)

    assert await repo.get_for_owner(interview.id, owner.id) == interview


async def test_get_for_owner_returns_the_requested_interview(repo, session, owner, application):
    await add_interview(session, application)
    second = await add_interview(session, application)

    assert await repo.get_for_owner(second.id, owner.id) == second


async def test_get_for_owner_hides_interviews_of_other_users(repo, session, stranger, application):
    interview = await add_interview(session, application)

    assert await repo.get_for_owner(interview.id, stranger.id) is None


async def test_list_for_application_is_chronological(repo, session, owner, application):
    last = await add_interview(session, application, days=10)
    first = await add_interview(session, application, days=1)
    middle = await add_interview(session, application, days=5)

    result = await repo.list_for_application(application.id, owner.id)

    assert result == [first, middle, last]


async def test_list_for_application_breaks_date_ties_by_id(repo, session, owner, application):
    # Explicit ids, inserted in reverse: insertion order must not decide the result.
    higher = await add_interview(session, application, id=900_002)
    lower = await add_interview(session, application, id=900_001)

    result = await repo.list_for_application(application.id, owner.id)

    assert result == [lower, higher]


async def test_list_for_application_excludes_other_applications(repo, session, owner, application):
    interview = await add_interview(session, application)
    other_application = await create_application(session, owner)
    await add_interview(session, other_application)

    result = await repo.list_for_application(application.id, owner.id)

    assert result == [interview]


async def test_list_for_application_is_empty_for_other_users(repo, session, stranger, application):
    await add_interview(session, application)

    assert await repo.list_for_application(application.id, stranger.id) == []


async def test_deleting_an_application_deletes_its_interviews(session, application):
    interview = await add_interview(session, application)
    interview_id = interview.id

    await JobApplicationRepository(session).delete(application)

    count = select(func.count()).select_from(Interview).where(Interview.id == interview_id)
    assert await session.scalar(count) == 0
