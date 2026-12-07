from datetime import datetime
from typing import Any
from uuid import UUID

from sqlalchemy import DateTime, Index, func
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base


class OutboxEvent(Base):
    """An Event waiting to be delivered to the notifier (transactional outbox, ADR 0005).

    Written in the same transaction as the change it announces, so both are saved or
    neither is. The worker's relay delivers it and sets `sent_at`.
    """

    __tablename__ = "outbox_events"
    __table_args__ = (
        # Only the pending rows: the relay's query stays cheap however many were sent.
        Index("ix_outbox_events_pending", "id", postgresql_where="sent_at IS NULL"),
    )

    # Also the delivery order: the relay sends the oldest first.
    id: Mapped[int] = mapped_column(primary_key=True)
    # Not unique on purpose: a Reminder can repeat its id (see reminder_event_id), and
    # dropping repeats is the notifier's job.
    event_id: Mapped[UUID]
    # The Event as JSON, exactly as it will be sent.
    payload: Mapped[dict[str, Any]] = mapped_column(JSONB)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    sent_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    # Failed deliveries. Past the limit the relay stops trying: a dead letter.
    attempts: Mapped[int] = mapped_column(default=0, server_default="0")
    # Not before this instant: each failure pushes it further (exponential backoff), so a
    # notifier that is down for a while doesn't burn every attempt in a minute.
    next_attempt_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
