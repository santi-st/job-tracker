from datetime import UTC, datetime, timedelta, timezone

from app.schemas.events import (
    InterviewReminderData,
    InterviewReminderEvent,
    Recipient,
    reminder_event_id,
)

DATE = datetime(2026, 12, 3, 18, 0, tzinfo=UTC)


def test_reminder_id_is_the_same_for_the_same_interview_and_date():
    # A retry of the same reminder: the notifier must see the same id to drop it.
    assert reminder_event_id(7, DATE) == reminder_event_id(7, DATE)


def test_reminder_id_changes_when_the_interview_is_rescheduled():
    assert reminder_event_id(7, DATE) != reminder_event_id(7, DATE + timedelta(hours=1))


def test_reminder_id_is_different_for_another_interview_on_the_same_date():
    assert reminder_event_id(7, DATE) != reminder_event_id(8, DATE)


def test_reminder_id_depends_on_the_instant_not_on_its_time_zone():
    # 18:00Z and 15:00-03:00 are the same date (CONTEXT.md, Rescheduling).
    same_instant = DATE.astimezone(timezone(timedelta(hours=-3)))

    assert reminder_event_id(7, same_instant) == reminder_event_id(7, DATE)


def test_reminder_event_serializes_with_its_type_and_data():
    event = InterviewReminderEvent(
        event_id=reminder_event_id(7, DATE),
        recipient=Recipient(email="ana@example.com"),
        data=InterviewReminderData(
            application_id=1,
            interview_id=7,
            company="Acme",
            position="Backend Engineer",
            scheduled_at=DATE,
        ),
    )

    body = event.model_dump(mode="json")

    assert body["type"] == "interview.reminder"
    assert body["data"] == {
        "application_id": 1,
        "interview_id": 7,
        "company": "Acme",
        "position": "Backend Engineer",
        "scheduled_at": "2026-12-03T18:00:00Z",
    }
