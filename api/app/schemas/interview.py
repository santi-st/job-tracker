from datetime import UTC, datetime
from typing import Annotated, Self

from pydantic import AfterValidator, AwareDatetime, BaseModel, ConfigDict, Field

from app.models.interview import InterviewStatus
from app.schemas.patch import not_sent


def _to_utc(value: datetime) -> datetime:
    try:
        return value.astimezone(UTC)
    except OverflowError as exc:
        # Pydantic only turns ValueError into a 422; anything else would be a 500.
        raise ValueError("date out of range") from exc


# AwareDatetime rejects dates without a time zone: "15:00" alone isn't an exact instant.
ScheduledAt = Annotated[AwareDatetime, AfterValidator(_to_utc)]


class InterviewCreate(BaseModel):
    # The offset is required: "-03:00" is Buenos Aires. Stored and returned in UTC.
    model_config = ConfigDict(
        json_schema_extra={"examples": [{"scheduled_at": "2026-12-10T15:00:00-03:00"}]}
    )

    scheduled_at: ScheduledAt


class InterviewUpdate(BaseModel):
    """PATCH body: every field is optional and only the ones sent are applied."""

    scheduled_at: ScheduledAt = not_sent()
    status: InterviewStatus = not_sent()


class InterviewRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    application_id: int
    scheduled_at: datetime
    status: InterviewStatus
    created_at: datetime
    updated_at: datetime


class InterviewDetailsRead(InterviewRead):
    """An Interview as its own endpoints return it: with what it allows now."""

    allowed_statuses: list[InterviewStatus] = Field(
        description="The Statuses it can change to now. Clients offer these instead of "
        "keeping a copy of the rules."
    )
    can_reschedule: bool = Field(description="Whether its date can change now.")

    @classmethod
    def build(
        cls, interview: object, allowed_statuses: list[InterviewStatus], can_reschedule: bool
    ) -> Self:
        stored = InterviewRead.model_validate(interview).model_dump()
        return cls(**stored, allowed_statuses=allowed_statuses, can_reschedule=can_reschedule)
