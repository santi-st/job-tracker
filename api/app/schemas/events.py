"""Contrato de los Eventos que la API le manda al notifier (`POST /notify`).

El notifier valida el mismo contrato con zod (notifier/src/schemas/event.schema.ts).
Si cambia uno, hay que cambiar el otro.
"""

from datetime import UTC, datetime
from typing import Literal
from uuid import UUID, uuid4

from pydantic import BaseModel, EmailStr, Field


class Recipient(BaseModel):
    email: EmailStr


class ApplicationCreatedData(BaseModel):
    application_id: int
    company: str
    position: str


class ApplicationCreatedEvent(BaseModel):
    event_id: UUID = Field(default_factory=uuid4)
    type: Literal["application.created"] = "application.created"
    occurred_at: datetime = Field(default_factory=lambda: datetime.now(UTC))
    recipient: Recipient
    data: ApplicationCreatedData


# Con más tipos de Evento esto pasa a ser una unión discriminada por `type`.
Event = ApplicationCreatedEvent
