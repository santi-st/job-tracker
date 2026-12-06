from datetime import UTC, datetime
from typing import Annotated

from pydantic import AfterValidator, AwareDatetime, BaseModel, ConfigDict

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
