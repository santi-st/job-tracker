"""Contract of the Events the API sends to the notifier (`POST /notify`).

The notifier validates the same contract with zod (notifier/src/schemas/event.schema.ts).
If one changes, the other must change too.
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


# With more Event types this becomes a union discriminated by `type`.
Event = ApplicationCreatedEvent
