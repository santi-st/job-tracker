from datetime import UTC, datetime, timedelta, timezone

import pytest
from sqlalchemy import event, func, select

from app.models.interview import Interview, InterviewStatus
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
    # Straight through the session, to set any field and not depend on `repo.create`.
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


async def test_create_assigns_id_and_timestamps(repo, application):
    interview = await repo.create(application_id=application.id, scheduled_at=BASE_DATE)

    assert interview.id is not None
    assert interview.created_at is not None
    assert interview.updated_at is not None


async def test_create_starts_as_scheduled(repo, application):
    interview = await repo.create(application_id=application.id, scheduled_at=BASE_DATE)

    assert interview.status == InterviewStatus.SCHEDULED


async def test_create_belongs_to_the_given_application(repo, owner, application):
    interview = await repo.create(application_id=application.id, scheduled_at=BASE_DATE)

    assert await repo.list_for_application(application.id, owner.id) == [interview]


async def test_create_keeps_the_exact_instant(repo, session, application):
    buenos_aires = timezone(timedelta(hours=-3))
    interview = await repo.create(
        application_id=application.id,
        scheduled_at=datetime(2026, 12, 1, 15, 0, tzinfo=buenos_aires),
    )

    # A column query reads from the database, not from the object in memory.
    stored = await session.scalar(
        select(Interview.scheduled_at).where(Interview.id == interview.id)
    )
    assert stored == datetime(2026, 12, 1, 18, 0, tzinfo=UTC)


async def test_update_changes_only_given_fields(repo, session, application):
    interview = await add_interview(session, application, status=InterviewStatus.COMPLETED)
    new_date = BASE_DATE + timedelta(days=7)

    await repo.update(interview, {"scheduled_at": new_date})

    row = await session.execute(
        select(Interview.scheduled_at, Interview.status).where(Interview.id == interview.id)
    )
    assert row.one() == (new_date, InterviewStatus.COMPLETED)


async def test_update_returns_the_interview_fully_loaded(repo, session, application):
    interview = await add_interview(session, application)

    updated = await repo.update(interview, {"status": InterviewStatus.CANCELLED})

    # `updated_at` is set by Postgres: without the refresh, reading it would need a query.
    assert updated.updated_at is not None


async def test_create_leaves_the_commit_to_the_caller(repo, session, owner, application):
    application_id, owner_id = application.id, owner.id
    await session.commit()
    await repo.create(application_id=application_id, scheduled_at=BASE_DATE)

    await session.rollback()

    assert await repo.list_for_application(application_id, owner_id) == []


async def test_update_leaves_the_commit_to_the_caller(repo, session, application):
    interview = await add_interview(session, application)
    await session.commit()
    await repo.update(interview, {"status": InterviewStatus.CANCELLED})

    await session.rollback()

    await session.refresh(interview)
    assert interview.status == InterviewStatus.SCHEDULED


async def test_deleting_an_application_deletes_its_interviews(session, application):
    interview = await add_interview(session, application)
    interview_id = interview.id

    await JobApplicationRepository(session).delete(application)

    count = select(func.count()).select_from(Interview).where(Interview.id == interview_id)
    assert await session.scalar(count) == 0


# --- next_by_application. "Now" is BASE_DATE: `days` is how far from it each one is. ---


async def test_next_is_the_nearest_upcoming_interview(repo, session, owner, application):
    # Neither the first nor the last inserted, so insertion order can't decide the result.
    await add_interview(session, application, days=5)
    nearest = await add_interview(session, application, days=1)
    await add_interview(session, application, days=10)

    result = await repo.next_by_application([application.id], owner.id, BASE_DATE)

    assert result == {application.id: nearest}


async def test_next_skips_past_interviews(repo, session, owner, application):
    await add_interview(session, application, days=-1)
    upcoming = await add_interview(session, application, days=3)

    result = await repo.next_by_application([application.id], owner.id, BASE_DATE)

    assert result == {application.id: upcoming}


async def test_next_includes_an_interview_that_starts_right_now(repo, session, owner, application):
    starting = await add_interview(session, application)

    result = await repo.next_by_application([application.id], owner.id, BASE_DATE)

    assert result == {application.id: starting}


async def test_next_excludes_an_interview_that_already_started(repo, session, owner, application):
    await add_interview(session, application)

    now = BASE_DATE + timedelta(microseconds=1)

    assert await repo.next_by_application([application.id], owner.id, now) == {}


@pytest.mark.parametrize("status", [InterviewStatus.COMPLETED, InterviewStatus.CANCELLED])
async def test_next_skips_interviews_that_are_not_scheduled(
    repo, session, owner, application, status
):
    await add_interview(session, application, days=1, status=status)
    scheduled = await add_interview(session, application, days=2)

    result = await repo.next_by_application([application.id], owner.id, BASE_DATE)

    assert result == {application.id: scheduled}


async def test_next_breaks_date_ties_by_id(repo, session, owner, application):
    await add_interview(session, application, id=900_002)
    lower = await add_interview(session, application, id=900_001)

    result = await repo.next_by_application([application.id], owner.id, BASE_DATE)

    assert result == {application.id: lower}


async def test_next_returns_one_per_application(repo, session, owner, application):
    other = await create_application(session, owner)
    without_interviews = await create_application(session, owner)
    later = await add_interview(session, application, days=8)
    sooner = await add_interview(session, other, days=1)
    await add_interview(session, other, days=2)

    ids = [application.id, other.id, without_interviews.id]
    result = await repo.next_by_application(ids, owner.id, BASE_DATE)

    assert result == {application.id: later, other.id: sooner}


async def test_next_excludes_applications_that_were_not_requested(
    repo, session, owner, application
):
    other = await create_application(session, owner)
    await add_interview(session, other, days=1)

    assert await repo.next_by_application([application.id], owner.id, BASE_DATE) == {}


async def test_next_hides_interviews_of_other_users(repo, session, stranger, application):
    await add_interview(session, application, days=1)

    assert await repo.next_by_application([application.id], stranger.id, BASE_DATE) == {}


async def test_next_of_no_applications_is_empty(repo, session, owner, application):
    await add_interview(session, application, days=1)

    assert await repo.next_by_application([], owner.id, BASE_DATE) == {}


async def test_next_takes_one_query_for_any_number_of_applications(repo, session, owner):
    applications = [await create_application(session, owner) for _ in range(3)]
    for application in applications:
        await add_interview(session, application, days=1)
    queries = []

    def record(connection, cursor, statement, *args):
        queries.append(statement)

    connection = (await session.connection()).sync_connection
    event.listen(connection, "before_cursor_execute", record)
    await repo.next_by_application([a.id for a in applications], owner.id, BASE_DATE)
    event.remove(connection, "before_cursor_execute", record)

    assert len(queries) == 1


# --- next_due_reminder. The window goes from BASE_DATE to one day later. ---

WINDOW = {"due_from": BASE_DATE, "due_until": BASE_DATE + timedelta(days=1)}
OPEN = [ApplicationStatus.APPLIED, ApplicationStatus.INTERVIEWING, ApplicationStatus.OFFER]


async def next_due(repo, *, open_statuses=OPEN, after_id=0, **window):
    return await repo.next_due_reminder(
        **(WINDOW | window), open_statuses=open_statuses, after_id=after_id
    )


async def add_at(session, application, offset: timedelta, **fields):
    interview = Interview(application_id=application.id, scheduled_at=BASE_DATE + offset, **fields)
    session.add(interview)
    await session.flush()
    return interview


async def test_due_reminder_is_a_scheduled_interview_inside_the_window(repo, session, application):
    interview = await add_at(session, application, timedelta(hours=3))

    assert await next_due(repo) == interview


@pytest.mark.parametrize(
    "offset",
    [timedelta(0), timedelta(days=1)],
    ids=["starts right now", "exactly at the end of the window"],
)
async def test_due_reminder_includes_both_ends_of_the_window(repo, session, application, offset):
    interview = await add_at(session, application, offset)

    assert await next_due(repo) == interview


@pytest.mark.parametrize(
    "offset",
    [-timedelta(microseconds=1), timedelta(days=1, microseconds=1)],
    ids=["already started", "too far ahead"],
)
async def test_due_reminder_excludes_interviews_outside_the_window(
    repo, session, application, offset
):
    await add_at(session, application, offset)

    assert await next_due(repo) is None


@pytest.mark.parametrize("status", [InterviewStatus.COMPLETED, InterviewStatus.CANCELLED])
async def test_due_reminder_excludes_interviews_that_are_not_scheduled(
    repo, session, application, status
):
    await add_at(session, application, timedelta(hours=3), status=status)

    assert await next_due(repo) is None


async def test_due_reminder_only_looks_at_the_given_application_statuses(
    repo, session, application
):
    # `application` is `applied`: which statuses count as open is the service's decision.
    interview = await add_at(session, application, timedelta(hours=3))

    assert await next_due(repo, open_statuses=[ApplicationStatus.INTERVIEWING]) is None
    assert await next_due(repo, open_statuses=[ApplicationStatus.APPLIED]) == interview


async def test_due_reminder_excludes_interviews_already_reminded_for_their_date(
    repo, session, application
):
    date = BASE_DATE + timedelta(hours=3)
    await add_at(session, application, timedelta(hours=3), reminded_for=date)

    assert await next_due(repo) is None


async def test_due_reminder_includes_interviews_reminded_for_another_date(
    repo, session, application
):
    # Rescheduled after the reminder: the old one was for a date that no longer applies.
    interview = await add_at(
        session, application, timedelta(hours=3), reminded_for=BASE_DATE + timedelta(days=5)
    )

    assert await next_due(repo) == interview


async def test_due_reminder_goes_by_id_and_starts_after_the_given_one(repo, session, application):
    # Explicit ids, inserted in reverse: insertion order must not decide the result.
    second = await add_at(session, application, timedelta(hours=1), id=900_002)
    first = await add_at(session, application, timedelta(hours=2), id=900_001)

    assert await next_due(repo) == first
    assert await next_due(repo, after_id=first.id) == second
    assert await next_due(repo, after_id=second.id) is None


async def test_due_reminder_includes_every_owner(repo, session, stranger, application):
    # The worker acts for nobody in particular: it reminds every User.
    theirs = await create_application(session, stranger)
    interview = await add_at(session, theirs, timedelta(hours=3))

    assert await next_due(repo) == interview


async def test_due_reminder_comes_with_its_application_and_owner(repo, session, application):
    await add_at(session, application, timedelta(hours=3))
    # Forget what's in memory: whatever isn't loaded by the query itself would need a lazy
    # load, which async SQLAlchemy doesn't do (MissingGreenlet).
    session.expunge_all()

    interview = await next_due(repo)

    assert interview.application.company == "Acme"
    assert interview.application.owner.email == "ana@example.com"
