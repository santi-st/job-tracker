from datetime import UTC, datetime, timedelta
from unittest.mock import AsyncMock, Mock

import pytest

from app.integrations.notifier_client import NotifierClient
from app.models.interview import Interview
from app.models.job_application import ApplicationStatus, JobApplication
from app.models.user import User
from app.repositories.interview_repository import InterviewRepository
from app.schemas.events import InterviewReminderEvent, reminder_event_id
from app.services.ports import Clock, UnitOfWork
from app.services.reminder_service import ReminderRound, ReminderService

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
def sender() -> AsyncMock:
    # spec=NotifierClient: the mock only has `send`, and it's async like the real one.
    sender = AsyncMock(spec=NotifierClient)
    sender.send.return_value = True
    return sender


@pytest.fixture
def uow() -> AsyncMock:
    return AsyncMock(spec=UnitOfWork)


@pytest.fixture
def service(interviews, sender, uow) -> ReminderService:
    clock = Mock(spec=Clock)
    clock.now.return_value = NOW
    return ReminderService(interviews, uow, sender, clock, window=WINDOW)


def sent_events(sender) -> list[InterviewReminderEvent]:
    return [call.args[0] for call in sender.send.await_args_list]


async def test_looks_for_interviews_from_now_until_the_end_of_the_window(service, interviews):
    await service.send_due_reminders()

    kwargs = interviews.list_due_reminders.await_args.kwargs
    assert (kwargs["due_from"], kwargs["due_until"]) == (NOW, NOW + WINDOW)


async def test_only_looks_at_job_applications_that_are_not_in_a_final_status(service, interviews):
    await service.send_due_reminders()

    open_statuses = interviews.list_due_reminders.await_args.kwargs["open_statuses"]
    assert set(open_statuses) == {
        ApplicationStatus.APPLIED,
        ApplicationStatus.INTERVIEWING,
        ApplicationStatus.OFFER,
    }


async def test_sends_one_reminder_per_due_interview(service, interviews, sender):
    interviews.list_due_reminders.return_value = [make_interview(1), make_interview(2)]

    await service.send_due_reminders()

    assert [event.data.interview_id for event in sent_events(sender)] == [1, 2]


async def test_the_reminder_goes_to_the_owner_and_describes_the_interview(service, sender):
    await service.send_due_reminders()

    [event] = sent_events(sender)
    assert event.recipient.email == "ana@example.com"
    assert event.data.model_dump() == {
        "application_id": 10,
        "interview_id": 1,
        "company": "Acme",
        "position": "Dev",
        "scheduled_at": NOW + timedelta(hours=3),
    }


async def test_the_reminder_id_is_stable_for_the_interview_and_its_date(service, sender):
    # A resend after a crash carries the same id, so the notifier drops it.
    await service.send_due_reminders()

    [event] = sent_events(sender)
    assert event.event_id == reminder_event_id(1, NOW + timedelta(hours=3))


async def test_a_delivered_reminder_marks_its_interview_as_notified(service, interviews):
    await service.send_due_reminders()

    interview, changes = interviews.update.await_args.args
    assert (interview.id, changes) == (1, {"notified": True})


async def test_each_delivered_reminder_is_committed_on_its_own(service, interviews, uow):
    # If the round stops halfway, what was already sent stays marked.
    interviews.list_due_reminders.return_value = [make_interview(1), make_interview(2)]

    await service.send_due_reminders()

    assert uow.commit.await_count == 2


async def test_the_interview_is_marked_only_after_the_reminder_was_sent(
    service, interviews, sender, uow
):
    # Send first, mark afterwards: a crash in between sends it twice (and the notifier
    # drops the repeat), instead of marking a reminder that was never sent.
    calls = Mock()
    calls.attach_mock(sender.send, "send")
    calls.attach_mock(interviews.update, "update")
    calls.attach_mock(uow.commit, "commit")

    await service.send_due_reminders()

    assert [call[0] for call in calls.mock_calls] == ["send", "update", "commit"]


async def test_a_failed_reminder_is_not_marked(service, interviews, sender, uow):
    # Still due: the next round tries again.
    sender.send.return_value = False

    await service.send_due_reminders()

    interviews.update.assert_not_awaited()
    uow.commit.assert_not_awaited()


async def test_a_failed_reminder_does_not_stop_the_rest(service, interviews, sender):
    interviews.list_due_reminders.return_value = [make_interview(1), make_interview(2)]
    sender.send.side_effect = [False, True]

    await service.send_due_reminders()

    [(interview, _changes)] = [call.args for call in interviews.update.await_args_list]
    assert interview.id == 2


async def test_reports_how_many_were_sent_and_how_many_failed(service, interviews, sender):
    interviews.list_due_reminders.return_value = [make_interview(i) for i in (1, 2, 3)]
    sender.send.side_effect = [True, False, True]

    result = await service.send_due_reminders()

    assert result == ReminderRound(sent=2, failed=1)


async def test_nothing_due_sends_nothing(service, interviews, sender):
    interviews.list_due_reminders.return_value = []

    result = await service.send_due_reminders()

    sender.send.assert_not_awaited()
    assert result == ReminderRound(sent=0, failed=0)
