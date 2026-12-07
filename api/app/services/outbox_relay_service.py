import logging
from dataclasses import dataclass
from datetime import timedelta

from pydantic import ValidationError

from app.models.outbox_event import OutboxEvent
from app.repositories.outbox_repository import OutboxRepository
from app.schemas.events import parse_event
from app.services.ports import Clock, EventSender, UnitOfWork

logger = logging.getLogger(__name__)


_FIRST_RETRY = timedelta(seconds=10)
_LONGEST_RETRY = timedelta(hours=1)


def retry_delay(attempts: int) -> timedelta:
    """How long to wait after the `attempts`-th failure: 10 s, 20 s, 40 s... up to 1 h.

    Exponential backoff. With the default 15 attempts an Event survives a notifier that
    is down for about 6 hours (10 s + 20 s + ... + 2560 s, then 1 h each), while a poison
    Event stops being retried every few seconds.
    """
    return min(_FIRST_RETRY * 2 ** (attempts - 1), _LONGEST_RETRY)


@dataclass(frozen=True)
class RelayRound:
    """What one round did, for the worker to log."""

    sent: int
    failed: int


class OutboxRelayService:
    """Delivers the Events waiting in the outbox (ADR 0005). Run by the worker.

    Send first, mark afterwards: a crash in between sends the Event again next round
    (at-least-once), and the notifier drops the repeat by its `event_id`.
    """

    def __init__(
        self,
        outbox: OutboxRepository,
        uow: UnitOfWork,
        sender: EventSender,
        clock: Clock,
        *,
        batch_size: int,
        max_attempts: int,
    ) -> None:
        self._outbox = outbox
        self._uow = uow
        self._sender = sender
        self._clock = clock
        self._batch_size = batch_size
        self._max_attempts = max_attempts

    async def relay_pending(self) -> RelayRound:
        now = self._clock.now()
        rows = await self._outbox.list_pending(
            now=now, limit=self._batch_size, max_attempts=self._max_attempts
        )
        sent = 0
        for row in rows:
            if await self._deliver(row):
                await self._outbox.mark_sent(row, self._clock.now())
                sent += 1
            else:
                # Not marked: it's retried later, until it runs out of attempts.
                retry_at = self._clock.now() + retry_delay(row.attempts + 1)
                await self._outbox.record_failure(row, retry_at)
            # One commit per Event: if the round stops halfway, what was delivered stays
            # marked, and only the rest is sent again.
            await self._uow.commit()
        return RelayRound(sent=sent, failed=len(rows) - sent)

    async def _deliver(self, row: OutboxEvent) -> bool:
        try:
            event = parse_event(row.payload)
        except ValidationError:
            # Written under an older Event contract, for example. Raising would block every
            # round on this same row; counted as a failure, it ends up as a dead letter.
            logger.error("Outbox event %s has an invalid payload", row.event_id, exc_info=True)
            return False
        return await self._sender.send(event)
