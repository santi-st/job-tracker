"""Ports: interfaces the services need and the infrastructure implements
(app/integrations/). The service decides WHAT to publish; the adapter decides HOW."""

from typing import Protocol

from app.schemas.events import Event


class EventPublisher(Protocol):
    def publish(self, event: Event) -> None:
        """Publishes an Event. Doesn't block or fail because of delivery problems."""
        ...
