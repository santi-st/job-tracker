from datetime import datetime

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.outbox_event import OutboxEvent
from app.schemas.events import Event


class OutboxRepository:
    """The outbox table. It's also the EventPublisher the services use (ports.py)."""

    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    def publish(self, event: Event) -> None:
        # Only adds the row to the session: no SQL yet, nothing sent. It's written by the
        # service's commit, together with the change it announces, or rolled back with it.
        self._session.add(
            OutboxEvent(event_id=event.event_id, payload=event.model_dump(mode="json"))
        )

    async def list_pending(
        self, *, now: datetime, limit: int, max_attempts: int
    ) -> list[OutboxEvent]:
        """Unsent Events due for an attempt (and with attempts left), oldest first."""
        stmt = (
            select(OutboxEvent)
            .where(
                OutboxEvent.sent_at.is_(None),
                OutboxEvent.attempts < max_attempts,
                OutboxEvent.next_attempt_at <= now,
            )
            .order_by(OutboxEvent.id)
            .limit(limit)
        )
        return list(await self._session.scalars(stmt))

    async def mark_sent(self, row: OutboxEvent, sent_at: datetime) -> None:
        row.sent_at = sent_at
        await self._session.flush()

    async def record_failure(self, row: OutboxEvent, retry_at: datetime) -> None:
        row.attempts += 1
        row.next_attempt_at = retry_at
        await self._session.flush()
