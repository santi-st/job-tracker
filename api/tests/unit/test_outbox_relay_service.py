from datetime import UTC, datetime, timedelta
from unittest.mock import AsyncMock, Mock

import pytest

from app.models.outbox_event import OutboxEvent
from app.repositories.outbox_repository import OutboxRepository
from app.schemas.events import ApplicationCreatedData, ApplicationCreatedEvent, Recipient
from app.services.outbox_relay_service import OutboxRelayService, RelayRound, retry_delay
from app.services.ports import UnitOfWork

NOW = datetime(2026, 12, 6, 12, 0, tzinfo=UTC)
BATCH_SIZE = 50
MAX_ATTEMPTS = 10


def make_event(application_id: int = 1) -> ApplicationCreatedEvent:
    return ApplicationCreatedEvent(
        recipient=Recipient(email="ana@example.com"),
        data=ApplicationCreatedData(application_id=application_id, company="Acme", position="Dev"),
    )


def make_row(event: ApplicationCreatedEvent) -> OutboxEvent:
    return OutboxEvent(event_id=event.event_id, payload=event.model_dump(mode="json"), attempts=0)


@pytest.fixture
def outbox() -> AsyncMock:
    repo = AsyncMock(spec=OutboxRepository)
    repo.list_pending.return_value = []
    return repo


@pytest.fixture
def uow() -> AsyncMock:
    return AsyncMock(spec=UnitOfWork)


@pytest.fixture
def sender() -> AsyncMock:
    sender = AsyncMock()
    sender.send.return_value = True
    return sender


@pytest.fixture
def service(outbox, uow, sender) -> OutboxRelayService:
    clock = Mock(now=Mock(return_value=NOW))
    return OutboxRelayService(
        outbox, uow, sender, clock, batch_size=BATCH_SIZE, max_attempts=MAX_ATTEMPTS
    )


def pending(outbox: AsyncMock, *events: ApplicationCreatedEvent) -> list[OutboxEvent]:
    rows = [make_row(event) for event in events]
    outbox.list_pending.return_value = rows
    return rows


async def test_reads_one_batch_of_events_that_still_have_attempts_left(service, outbox):
    await service.relay_pending()

    outbox.list_pending.assert_awaited_once_with(
        now=NOW, limit=BATCH_SIZE, max_attempts=MAX_ATTEMPTS
    )


async def test_sends_each_pending_event_as_it_was_published(service, outbox, sender):
    first, second = make_event(1), make_event(2)
    pending(outbox, first, second)

    await service.relay_pending()

    assert [call.args[0] for call in sender.send.await_args_list] == [first, second]


async def test_a_delivered_event_is_marked_as_sent_now(service, outbox):
    [row] = pending(outbox, make_event())

    await service.relay_pending()

    outbox.mark_sent.assert_awaited_once_with(row, NOW)


async def test_a_failed_delivery_is_retried_later_and_not_marked(service, outbox, sender):
    [row] = pending(outbox, make_event())
    row.attempts = 2
    sender.send.return_value = False

    await service.relay_pending()

    # Third failure: retry_delay(3) from now.
    outbox.record_failure.assert_awaited_once_with(row, NOW + retry_delay(3))
    outbox.mark_sent.assert_not_called()


async def test_each_event_is_committed_on_its_own(service, outbox, sender, uow):
    # If the round stops halfway, what was already delivered stays marked.
    pending(outbox, make_event(1), make_event(2))
    sender.send.side_effect = [True, False]

    await service.relay_pending()

    assert uow.commit.await_count == 2


async def test_a_failed_event_does_not_stop_the_rest(service, outbox, sender):
    _, second = pending(outbox, make_event(1), make_event(2))
    sender.send.side_effect = [False, True]

    await service.relay_pending()

    outbox.mark_sent.assert_awaited_once_with(second, NOW)


async def test_a_payload_that_no_longer_parses_counts_as_a_failure(service, outbox, sender):
    # For example, a row written before the Event contract changed. Sending it is pointless,
    # and raising would block every round on the same row.
    broken, ok = pending(outbox, make_event(1), make_event(2))
    broken.payload = {"type": "unknown"}

    await service.relay_pending()

    outbox.record_failure.assert_awaited_once_with(broken, NOW + retry_delay(1))
    sender.send.assert_awaited_once()
    outbox.mark_sent.assert_awaited_once_with(ok, NOW)


async def test_reports_how_many_were_sent_and_how_many_failed(service, outbox, sender):
    pending(outbox, make_event(1), make_event(2), make_event(3))
    sender.send.side_effect = [True, False, True]

    result = await service.relay_pending()

    assert result == RelayRound(sent=2, failed=1)


async def test_nothing_pending_sends_and_commits_nothing(service, sender, uow):
    result = await service.relay_pending()

    sender.send.assert_not_called()
    uow.commit.assert_not_called()
    assert result == RelayRound(sent=0, failed=0)


# --- backoff ---


def test_the_first_retry_comes_soon():
    assert retry_delay(1) == timedelta(seconds=10)


def test_each_retry_waits_twice_as_long_as_the_last():
    assert [retry_delay(n).total_seconds() for n in (1, 2, 3, 4)] == [10, 20, 40, 80]


def test_retries_never_wait_more_than_an_hour():
    assert retry_delay(20) == timedelta(hours=1)
