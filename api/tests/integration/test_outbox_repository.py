from datetime import UTC, datetime, timedelta

import pytest

from app.repositories.outbox_repository import OutboxRepository
from app.schemas.events import (
    ApplicationCreatedData,
    ApplicationCreatedEvent,
    Recipient,
    parse_event,
)

SENT_AT = datetime(2026, 12, 6, 12, 0, tzinfo=UTC)
# A fixed instant after any row a test publishes, so every new row is already due.
NOW = datetime(2100, 1, 1, tzinfo=UTC)


def make_event(application_id: int = 1) -> ApplicationCreatedEvent:
    return ApplicationCreatedEvent(
        recipient=Recipient(email="ana@example.com"),
        data=ApplicationCreatedData(application_id=application_id, company="Acme", position="Dev"),
    )


@pytest.fixture
def repo(session) -> OutboxRepository:
    return OutboxRepository(session)


async def test_a_published_event_is_pending_with_its_whole_payload(repo):
    event = make_event()

    repo.publish(event)
    [pending] = await repo.list_pending(now=NOW, limit=10, max_attempts=3)

    assert pending.event_id == event.event_id
    # The payload is the Event as it would be sent: parsing it back gives the same Event.
    assert parse_event(pending.payload) == event


async def test_pending_events_come_oldest_first(repo):
    repo.publish(make_event(1))
    repo.publish(make_event(2))

    pending = await repo.list_pending(now=NOW, limit=10, max_attempts=3)

    assert [row.payload["data"]["application_id"] for row in pending] == [1, 2]


async def test_a_sent_event_is_no_longer_pending(repo):
    repo.publish(make_event())
    [row] = await repo.list_pending(now=NOW, limit=10, max_attempts=3)

    await repo.mark_sent(row, SENT_AT)

    assert await repo.list_pending(now=NOW, limit=10, max_attempts=3) == []
    assert row.sent_at == SENT_AT


async def test_a_failure_is_counted_and_waits_until_its_retry(repo):
    repo.publish(make_event())
    [row] = await repo.list_pending(now=NOW, limit=10, max_attempts=3)
    retry_at = NOW + timedelta(seconds=10)

    await repo.record_failure(row, retry_at)

    assert row.attempts == 1
    assert await repo.list_pending(now=NOW, limit=10, max_attempts=3) == []
    assert await repo.list_pending(now=retry_at, limit=10, max_attempts=3) == [row]


async def test_an_event_that_used_up_its_attempts_is_no_longer_pending(repo):
    # A dead letter: it stays in the table, unsent, for someone to look at.
    repo.publish(make_event())
    [row] = await repo.list_pending(now=NOW, limit=10, max_attempts=2)
    await repo.record_failure(row, NOW)
    await repo.record_failure(row, NOW)

    assert await repo.list_pending(now=NOW, limit=10, max_attempts=2) == []


async def test_pending_events_are_read_in_batches(repo):
    for application_id in range(3):
        repo.publish(make_event(application_id + 1))

    pending = await repo.list_pending(now=NOW, limit=2, max_attempts=3)

    assert len(pending) == 2


async def test_the_same_event_id_can_be_published_twice(repo):
    # A reminder rescheduled A -> B -> A gets the same id again (reminder_event_id).
    # Dropping repeats is the notifier's job; the outbox must not refuse it.
    event = make_event()

    repo.publish(event)
    repo.publish(event.model_copy())

    assert len(await repo.list_pending(now=NOW, limit=10, max_attempts=3)) == 2
