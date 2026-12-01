from datetime import datetime

from pydantic import AwareDatetime, BaseModel, ConfigDict

from app.models.interview import InterviewStatus
from app.schemas.patch import not_sent


class InterviewCreate(BaseModel):
    # AwareDatetime rejects dates without a time zone: "15:00" alone isn't an exact instant.
    scheduled_at: AwareDatetime


class InterviewUpdate(BaseModel):
    """PATCH body: every field is optional and only the ones sent are applied."""

    scheduled_at: AwareDatetime = not_sent()
    status: InterviewStatus = not_sent()


class InterviewRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    application_id: int
    scheduled_at: datetime
    status: InterviewStatus
    created_at: datetime
    updated_at: datetime
