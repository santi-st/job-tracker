"""Ports: interfaces the services need and the infrastructure implements. The service
decides WHAT to do (publish an Event, confirm the changes); the adapter decides HOW."""

from datetime import datetime
from typing import Protocol

from app.schemas.events import Event


class UnitOfWork(Protocol):
    """All the writes of a use case, confirmed together or not at all.

    SQLAlchemy's AsyncSession already has this method, so it fulfills the port without
    an adapter (a Protocol doesn't require inheriting from it).
    """

    async def commit(self) -> None:
        """Confirms the changes. Without it, they're rolled back when the request ends."""
        ...


class EventPublisher(Protocol):
    def publish(self, event: Event) -> None:
        """Queues an Event to be delivered once the use case commits.

        Call it BEFORE committing: the adapter is the outbox (ADR 0005), so the Event is
        saved in the same transaction as the change it announces. Never sends anything
        itself, so it can't fail because of the notifier.
        """
        ...


class EventSender(Protocol):
    async def send(self, event: Event) -> bool:
        """Sends an Event right away and tells whether it was delivered. Never raises.

        Unlike EventPublisher, the caller waits for the result: it's for work that has to
        know (the reminders only mark what was delivered).
        """
        ...


class Clock(Protocol):
    def now(self) -> datetime:
        """The current time, always with time zone."""
        ...
