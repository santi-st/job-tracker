from datetime import UTC, datetime, timedelta
from unittest.mock import AsyncMock, Mock

import pytest

from app.models.interview import Interview
from app.models.job_application import ApplicationStatus, JobApplication
from app.models.user import User
from app.repositories.interview_repository import InterviewRepository
from app.schemas.events import InterviewReminderEvent, reminder_event_id
from app.services.ports import Clock, EventPublisher, UnitOfWork
from app.services.reminder_service import ReminderService

NOW = datetime(2026, 12, 2, 18, 0, tzinfo=UTC)
WINDOW = timedelta(hours=24)


def make_interview(interview_id: int, hours_ahead: int = 3) -> Interview:
    # Built the way list_due_reminders returns it: with its Job Application and Owner.
    owner = User(id=1, email="ana@example.com", hashed_password="x")
    application = JobApplication(id=10, owner=owner, company="Acme", position="Dev")
    return Interview(
        id=interview_id,
        application=application,
        application_id=application.id,
        scheduled_at=NOW + timedelta(hours=hours_ahead),
    )


@pytest.fixture
def interviews() -> AsyncMock:
    repo = AsyncMock(spec=InterviewRepository)
    repo.list_due_reminders.return_value = [make_interview(1)]
    return repo


@pytest.fixture
def publisher() -> Mock:
    # The outbox: publish() only adds a row to the session, so it isn't async.
    return Mock(spec=EventPublisher)


@pytest.fixture
def uow() -> AsyncMock:
    return AsyncMock(spec=UnitOfWork)


@pytest.fixture
def service(interviews, publisher, uow) -> ReminderService:
    clock = Mock(spec=Clock)
    clock.now.return_value = NOW
    return ReminderService(interviews, uow, publisher, clock, window=WINDOW)


def queued_events(publisher) -> list[InterviewReminderEvent]:
    return [call.args[0] for call in publisher.publish.call_args_list]


async def test_looks_for_interviews_from_now_until_the_end_of_the_window(service, interviews):
    await service.queue_due_reminders()

    kwargs = interviews.list_due_reminders.await_args.kwargs
    assert (kwargs["due_from"], kwargs["due_until"]) == (NOW, NOW + WINDOW)


async def test_only_looks_at_job_applications_that_are_not_in_a_final_status(service, interviews):
    await service.queue_due_reminders()

    open_statuses = interviews.list_due_reminders.await_args.kwargs["open_statuses"]
    assert set(open_statuses) == {
        ApplicationStatus.APPLIED,
        ApplicationStatus.INTERVIEWING,
        ApplicationStatus.OFFER,
    }


async def test_queues_one_reminder_per_due_interview(service, interviews, publisher):
    interviews.list_due_reminders.return_value = [make_interview(1), make_interview(2)]

    await service.queue_due_reminders()

    assert [event.data.interview_id for event in queued_events(publisher)] == [1, 2]


async def test_the_reminder_goes_to_the_owner_and_describes_the_interview(service, publisher):
    await service.queue_due_reminders()

    [event] = queued_events(publisher)
    assert event.recipient.email == "ana@example.com"
    assert event.data.model_dump() == {
        "application_id": 10,
        "interview_id": 1,
        "company": "Acme",
        "position": "Dev",
        "scheduled_at": NOW + timedelta(hours=3),
    }


async def test_the_reminder_id_is_stable_for_the_interview_and_its_date(service, publisher):
    # The relay may send it twice (at-least-once): the same id lets the notifier drop it.
    await service.queue_due_reminders()

    [event] = queued_events(publisher)
    assert event.event_id == reminder_event_id(1, NOW + timedelta(hours=3))


async def test_a_queued_reminder_marks_its_interview_as_notified(service, interviews):
    await service.queue_due_reminders()

    interview, changes = interviews.update.await_args.args
    assert (interview.id, changes) == (1, {"notified": True})


async def test_queueing_and_marking_go_in_one_commit(service, interviews, publisher, uow):
    # Both or neither: a marked Interview always has its reminder in the outbox, and a
    # queued reminder is never queued again. Delivery is the relay's job from here on.
    interviews.list_due_reminders.return_value = [make_interview(1), make_interview(2)]
    calls = Mock()
    calls.attach_mock(publisher.publish, "publish")
    calls.attach_mock(interviews.update, "update")
    calls.attach_mock(uow.commit, "commit")

    await service.queue_due_reminders()

    assert [call[0] for call in calls.mock_calls] == [
        "publish",
        "update",
        "publish",
        "update",
        "commit",
    ]


async def test_reports_how_many_were_queued(service, interviews):
    interviews.list_due_reminders.return_value = [make_interview(i) for i in (1, 2, 3)]

    assert await service.queue_due_reminders() == 3


async def test_nothing_due_queues_and_commits_nothing(service, interviews, publisher, uow):
    interviews.list_due_reminders.return_value = []

    assert await service.queue_due_reminders() == 0
    publisher.publish.assert_not_called()
    uow.commit.assert_not_awaited()
