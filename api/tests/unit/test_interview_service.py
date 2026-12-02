from datetime import UTC, datetime, timedelta, timezone
from unittest.mock import AsyncMock, Mock

import pytest

from app.core.errors import domain_error_handler
from app.models.interview import Interview, InterviewStatus
from app.models.job_application import ApplicationStatus, JobApplication
from app.models.user import User
from app.repositories.interview_repository import InterviewRepository
from app.repositories.job_application_repository import JobApplicationRepository
from app.schemas.events import ApplicationStatusChangedEvent
from app.schemas.interview import InterviewCreate, InterviewUpdate
from app.services.exceptions import (
    ApplicationClosedError,
    InterviewNotFoundError,
    InterviewNotScheduledError,
    InvalidStatusTransitionError,
    JobApplicationNotFoundError,
)
from app.services.interview_service import InterviewService
from app.services.ports import UnitOfWork

OWNER = User(id=1, email="ana@example.com", hashed_password="x")
DATE = datetime(2026, 12, 10, 18, 0, tzinfo=UTC)
OTHER_DATE = DATE + timedelta(days=1)
NEW_INTERVIEW = InterviewCreate(scheduled_at=DATE)
COMPLETE = InterviewUpdate(status=InterviewStatus.COMPLETED)

APPLICATION_ID = 10
INTERVIEW_ID = 20


def make_application(status=ApplicationStatus.INTERVIEWING) -> JobApplication:
    return JobApplication(
        id=APPLICATION_ID, owner_id=OWNER.id, company="Acme", position="Dev", status=status
    )


def make_interview(status=InterviewStatus.SCHEDULED, application_id=APPLICATION_ID) -> Interview:
    return Interview(
        id=INTERVIEW_ID, application_id=application_id, scheduled_at=DATE, status=status
    )


@pytest.fixture
def application() -> JobApplication:
    return make_application()


@pytest.fixture
def applications(application) -> AsyncMock:
    async def update_in_place(application, changes):
        # Mutates the object it receives, like the real repository.
        for field, value in changes.items():
            setattr(application, field, value)
        return application

    repo = AsyncMock(spec=JobApplicationRepository)
    repo.get_for_owner.return_value = application
    repo.get_for_owner_for_update.return_value = application
    repo.update.side_effect = update_in_place
    return repo


@pytest.fixture
def interviews() -> AsyncMock:
    repo = AsyncMock(spec=InterviewRepository)
    repo.create.return_value = make_interview()
    repo.get_for_owner.return_value = make_interview()
    return repo


@pytest.fixture
def uow() -> AsyncMock:
    return AsyncMock(spec=UnitOfWork)


@pytest.fixture
def publisher() -> Mock:
    return Mock()


@pytest.fixture
def calls(applications, interviews, uow, publisher) -> Mock:
    parent = Mock()
    parent.attach_mock(applications, "applications")
    parent.attach_mock(interviews, "interviews")
    parent.attach_mock(uow, "uow")
    parent.attach_mock(publisher, "publisher")
    return parent


@pytest.fixture
def service(interviews, applications, uow, publisher) -> InterviewService:
    return InterviewService(interviews, applications, uow, publisher)


def call_names(calls: Mock) -> list[str]:
    return [name for name, _, _ in calls.mock_calls]


# --- create ---


async def test_create_saves_the_interview_in_its_application(service, interviews):
    interview = await service.create(OWNER, APPLICATION_ID, NEW_INTERVIEW)

    interviews.create.assert_awaited_once_with(application_id=APPLICATION_ID, scheduled_at=DATE)
    assert interview is interviews.create.return_value


async def test_first_interview_locks_saves_everything_in_one_commit_and_publishes(
    service, application, calls
):
    application.status = ApplicationStatus.APPLIED

    await service.create(OWNER, APPLICATION_ID, NEW_INTERVIEW)

    assert call_names(calls) == [
        "applications.get_for_owner_for_update",
        "interviews.create",
        "applications.update",
        "uow.commit",
        "publisher.publish",
    ]


async def test_first_interview_moves_the_application_to_interviewing(
    service, application, applications
):
    application.status = ApplicationStatus.APPLIED

    await service.create(OWNER, APPLICATION_ID, NEW_INTERVIEW)

    applications.update.assert_awaited_once_with(
        application, {"status": ApplicationStatus.INTERVIEWING}
    )


async def test_first_interview_publishes_the_status_change(service, application, publisher):
    application.status = ApplicationStatus.APPLIED

    await service.create(OWNER, APPLICATION_ID, NEW_INTERVIEW)

    event = publisher.publish.call_args.args[0]
    assert isinstance(event, ApplicationStatusChangedEvent)
    assert event.recipient.email == OWNER.email
    assert event.data.from_status == ApplicationStatus.APPLIED
    assert event.data.to_status == ApplicationStatus.INTERVIEWING


@pytest.mark.parametrize("status", [ApplicationStatus.INTERVIEWING, ApplicationStatus.OFFER])
async def test_later_interviews_leave_the_application_as_it_is(service, application, calls, status):
    application.status = status

    await service.create(OWNER, APPLICATION_ID, NEW_INTERVIEW)

    assert call_names(calls) == [
        "applications.get_for_owner_for_update",
        "interviews.create",
        "uow.commit",
    ]


async def test_create_saves_nothing_in_a_closed_application(service, application, calls):
    application.status = ApplicationStatus.REJECTED

    with pytest.raises(ApplicationClosedError):
        await service.create(OWNER, APPLICATION_ID, NEW_INTERVIEW)

    assert call_names(calls) == ["applications.get_for_owner_for_update"]


async def test_create_raises_not_found_for_a_foreign_application(service, applications, calls):
    applications.get_for_owner_for_update.return_value = None

    with pytest.raises(JobApplicationNotFoundError):
        await service.create(OWNER, APPLICATION_ID, NEW_INTERVIEW)

    applications.get_for_owner_for_update.assert_awaited_once_with(APPLICATION_ID, OWNER.id)
    assert call_names(calls) == ["applications.get_for_owner_for_update"]


async def test_create_publishes_nothing_when_the_commit_fails(service, application, uow, publisher):
    application.status = ApplicationStatus.APPLIED
    uow.commit.side_effect = RuntimeError("database down")

    with pytest.raises(RuntimeError):
        await service.create(OWNER, APPLICATION_ID, NEW_INTERVIEW)

    publisher.publish.assert_not_called()


# --- update ---


async def test_update_locks_the_application_before_reading_the_interview(service, calls):
    await service.update(OWNER, APPLICATION_ID, INTERVIEW_ID, COMPLETE)

    assert call_names(calls) == [
        "applications.get_for_owner_for_update",
        "interviews.get_for_owner",
        "interviews.update",
        "uow.commit",
    ]


@pytest.mark.parametrize(
    "changes",
    [
        {"status": InterviewStatus.COMPLETED},
        {},
    ],
    # A new date also resets `notified`: see the reminder tests below.
    ids=["status", "nothing"],
)
async def test_update_applies_only_the_fields_sent(service, interviews, changes):
    result = await service.update(OWNER, APPLICATION_ID, INTERVIEW_ID, InterviewUpdate(**changes))

    interviews.update.assert_awaited_once_with(interviews.get_for_owner.return_value, changes)
    assert result is interviews.update.return_value


async def test_update_judges_date_and_status_together(service, interviews):
    interviews.get_for_owner.return_value = make_interview(InterviewStatus.CANCELLED)
    data = InterviewUpdate(status=InterviewStatus.SCHEDULED, scheduled_at=OTHER_DATE)

    await service.update(OWNER, APPLICATION_ID, INTERVIEW_ID, data)

    interviews.update.assert_awaited_once()


@pytest.mark.parametrize(
    ("application_status", "current", "changes", "error"),
    [
        (
            ApplicationStatus.INTERVIEWING,
            InterviewStatus.COMPLETED,
            {"status": InterviewStatus.CANCELLED},
            InvalidStatusTransitionError,
        ),
        (
            ApplicationStatus.INTERVIEWING,
            InterviewStatus.COMPLETED,
            {"scheduled_at": OTHER_DATE},
            InterviewNotScheduledError,
        ),
        (
            ApplicationStatus.REJECTED,
            InterviewStatus.SCHEDULED,
            {"scheduled_at": OTHER_DATE},
            ApplicationClosedError,
        ),
    ],
    ids=["transition", "reschedule", "closed application"],
)
async def test_update_does_not_save_what_the_rules_reject(
    service, application, interviews, uow, application_status, current, changes, error
):
    application.status = application_status
    interviews.get_for_owner.return_value = make_interview(current)

    with pytest.raises(error):
        await service.update(OWNER, APPLICATION_ID, INTERVIEW_ID, InterviewUpdate(**changes))

    interviews.update.assert_not_awaited()
    uow.commit.assert_not_awaited()


async def test_update_raises_not_found_for_a_foreign_application(service, applications, calls):
    applications.get_for_owner_for_update.return_value = None

    with pytest.raises(JobApplicationNotFoundError):
        await service.update(OWNER, APPLICATION_ID, INTERVIEW_ID, COMPLETE)

    applications.get_for_owner_for_update.assert_awaited_once_with(APPLICATION_ID, OWNER.id)
    assert call_names(calls) == ["applications.get_for_owner_for_update"]


# The second case is the Owner's interview, but from ANOTHER of their applications: the lock
# taken wouldn't be the one that protects it.
MISSING = pytest.mark.parametrize(
    "found", [None, make_interview(application_id=99)], ids=["missing", "other application"]
)


@MISSING
async def test_update_raises_not_found_for_an_interview_outside_the_application(
    service, interviews, found
):
    interviews.get_for_owner.return_value = found

    with pytest.raises(InterviewNotFoundError):
        await service.update(OWNER, APPLICATION_ID, INTERVIEW_ID, COMPLETE)

    interviews.get_for_owner.assert_awaited_once_with(INTERVIEW_ID, OWNER.id)
    interviews.update.assert_not_awaited()


# --- get and list ---


async def test_get_returns_the_interview_without_locking_or_committing(service, interviews, calls):
    interview = await service.get(OWNER, APPLICATION_ID, INTERVIEW_ID)

    assert interview is interviews.get_for_owner.return_value
    assert call_names(calls) == ["interviews.get_for_owner"]


@MISSING
async def test_get_raises_not_found_for_an_interview_outside_the_application(
    service, interviews, found
):
    interviews.get_for_owner.return_value = found

    with pytest.raises(InterviewNotFoundError):
        await service.get(OWNER, APPLICATION_ID, INTERVIEW_ID)

    interviews.get_for_owner.assert_awaited_once_with(INTERVIEW_ID, OWNER.id)


async def test_list_returns_the_interviews_of_the_application(service, interviews):
    interviews.list_for_application.return_value = [make_interview()]

    result = await service.list_for_application(OWNER, APPLICATION_ID)

    assert result == interviews.list_for_application.return_value
    interviews.list_for_application.assert_awaited_once_with(APPLICATION_ID, OWNER.id)


async def test_list_of_a_foreign_application_is_not_found_instead_of_empty(service, applications):
    applications.get_for_owner.return_value = None

    with pytest.raises(JobApplicationNotFoundError):
        await service.list_for_application(OWNER, APPLICATION_ID)

    applications.get_for_owner.assert_awaited_once_with(APPLICATION_ID, OWNER.id)


async def test_interview_not_found_is_a_404():
    response = await domain_error_handler(None, InterviewNotFoundError(INTERVIEW_ID))

    assert response.status_code == 404


# --- Reminders: a new date needs its own reminder ---


async def test_rescheduling_marks_the_interview_as_not_notified(service, interviews):
    await service.update(
        OWNER, APPLICATION_ID, INTERVIEW_ID, InterviewUpdate(scheduled_at=OTHER_DATE)
    )

    changes = interviews.update.await_args.args[1]
    assert changes == {"scheduled_at": OTHER_DATE, "notified": False}


@pytest.mark.parametrize(
    "data",
    [
        InterviewUpdate(status=InterviewStatus.COMPLETED),
        InterviewUpdate(scheduled_at=DATE),
        # The same instant written in another time zone isn't a new date.
        InterviewUpdate(scheduled_at=DATE.astimezone(timezone(timedelta(hours=-3)))),
    ],
    ids=["only status", "same date", "same instant, other time zone"],
)
async def test_keeping_the_date_keeps_the_notified_flag(service, interviews, data):
    await service.update(OWNER, APPLICATION_ID, INTERVIEW_ID, data)

    assert "notified" not in interviews.update.await_args.args[1]


async def test_the_date_is_compared_as_an_instant(service, interviews):
    # The same 18:00Z, but held as 15:00-03:00: the clock reads differently, the instant doesn't.
    stored = make_interview()
    stored.scheduled_at = DATE.astimezone(timezone(timedelta(hours=-3)))
    interviews.get_for_owner.return_value = stored

    await service.update(OWNER, APPLICATION_ID, INTERVIEW_ID, InterviewUpdate(scheduled_at=DATE))

    assert "notified" not in interviews.update.await_args.args[1]
