"""Contract of the Events the API sends to the notifier (`POST /notify`).

The notifier validates the same contract with zod (notifier/src/schemas/event.schema.ts).
If one changes, the other must change too.
"""

from datetime import UTC, datetime
from typing import Annotated, Literal
from uuid import UUID, uuid4

from pydantic import BaseModel, EmailStr, Field

from app.models.job_application import ApplicationStatus


class Recipient(BaseModel):
    email: EmailStr


class BaseEvent(BaseModel):
    """Envelope shared by every Event; each one adds its own `type` and `data`."""

    event_id: UUID = Field(default_factory=uuid4)
    occurred_at: datetime = Field(default_factory=lambda: datetime.now(UTC))
    recipient: Recipient


class ApplicationCreatedData(BaseModel):
    application_id: int
    company: str
    position: str


class ApplicationCreatedEvent(BaseEvent):
    type: Literal["application.created"] = "application.created"
    data: ApplicationCreatedData


class ApplicationStatusChangedData(BaseModel):
    application_id: int
    company: str
    position: str
    from_status: ApplicationStatus
    to_status: ApplicationStatus


class ApplicationStatusChangedEvent(BaseEvent):
    type: Literal["application.status_changed"] = "application.status_changed"
    data: ApplicationStatusChangedData


# `type` tells which Event it is (mirrors the notifier's z.discriminatedUnion).
Event = Annotated[
    ApplicationCreatedEvent | ApplicationStatusChangedEvent, Field(discriminator="type")
]
