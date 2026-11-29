"""Puertos: interfaces que necesitan los services y que implementa la infraestructura
(app/integrations/). El service decide QUÉ publicar; el adaptador decide CÓMO."""

from typing import Protocol

from app.schemas.events import Event


class EventPublisher(Protocol):
    def publish(self, event: Event) -> None:
        """Publica un Evento. No bloquea ni falla por problemas de entrega."""
        ...
