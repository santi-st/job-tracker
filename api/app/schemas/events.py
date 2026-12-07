"""Contract of the Events the API sends to the notifier (`POST /notify`).

The notifier validates the same contract with zod (notifier/src/schemas/event.schema.ts).
If one changes, the other must change too.
"""

from datetime import UTC, datetime
from typing import Annotated, Literal
from uuid import UUID, uuid4, uuid5

from pydantic import BaseModel, EmailStr, Field, TypeAdapter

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


class InterviewReminderData(BaseModel):
    application_id: int
    interview_id: int
    company: str
    position: str
    scheduled_at: datetime


class InterviewReminderEvent(BaseEvent):
    """Sent by the worker, not by a request: its `event_id` comes from reminder_event_id."""

    type: Literal["interview.reminder"] = "interview.reminder"
    data: InterviewReminderData


# Fixed forever: changing it would change every reminder id.
_REMINDER_NAMESPACE = UUID("3b0d6f2e-8c4a-4e1b-9f7d-2a5c8e1b6d40")


def reminder_event_id(interview_id: int, scheduled_at: datetime) -> UUID:
    """The same id for every send of one Interview's reminder for one date.

    The worker sends first and marks the Interview afterwards (at-least-once), so a
    reminder can be sent twice; the notifier drops the repeated id. A new date is a new
    Reminder, so it gets a new id. The date goes in as UTC: the same instant in another
    time zone is the same date.
    """
    return uuid5(_REMINDER_NAMESPACE, f"{interview_id}:{scheduled_at.astimezone(UTC).isoformat()}")


# `type` tells which Event it is (mirrors the notifier's z.discriminatedUnion).
Event = Annotated[
    ApplicationCreatedEvent | ApplicationStatusChangedEvent | InterviewReminderEvent,
    Field(discriminator="type"),
]

_event_adapter: TypeAdapter[Event] = TypeAdapter(Event)


def parse_event(payload: object) -> Event:
    """An Event back from its JSON form (the outbox stores it like that). `type` picks
    the class."""
    return _event_adapter.validate_python(payload)
