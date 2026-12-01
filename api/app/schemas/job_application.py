from datetime import datetime
from typing import Annotated, Self

from pydantic import (
    AfterValidator,
    BaseModel,
    ConfigDict,
    Field,
    HttpUrl,
    StringConstraints,
    TypeAdapter,
    model_validator,
)

from app.models.interview import Interview
from app.models.job_application import ApplicationStatus, JobApplication
from app.schemas.interview import InterviewRead

_http_url = TypeAdapter(HttpUrl)


def _validate_http_url(value: str) -> str:
    # Validates that it's an http(s) URL but keeps the string exactly as the user
    # sent it (HttpUrl would normalize it, for example by adding a trailing "/").
    _http_url.validate_python(value)
    return value


# Constraints defined once and shared by Create and Update.
CompanyName = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)]
PositionTitle = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)
]
JobUrl = Annotated[str, StringConstraints(max_length=2048), AfterValidator(_validate_http_url)]


class JobApplicationCreate(BaseModel):
    company: CompanyName
    position: PositionTitle
    status: ApplicationStatus = ApplicationStatus.APPLIED
    job_url: JobUrl | None = None


class JobApplicationUpdate(BaseModel):
    """PATCH body: every field is optional and only the ones sent are applied."""

    company: CompanyName | None = None
    position: PositionTitle | None = None
    status: ApplicationStatus | None = None
    job_url: JobUrl | None = None

    @model_validator(mode="after")
    def _reject_null_for_required_fields(self) -> Self:
        # "Not sending the field" (don't change it) is different from sending it as null.
        # job_url can go back to null; the other fields can't.
        for field in ("company", "position", "status"):
            if field in self.model_fields_set and getattr(self, field) is None:
                raise ValueError(f"{field} cannot be null")
        return self


class JobApplicationFilters(BaseModel):
    """Query params for the list endpoint."""

    status: ApplicationStatus | None = None
    limit: int = Field(default=50, ge=1, le=100)
    offset: int = Field(default=0, ge=0)


class _StoredFields(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    company: str
    position: str
    status: ApplicationStatus
    job_url: str | None
    created_at: datetime
    updated_at: datetime


class JobApplicationRead(_StoredFields):
    next_interview: InterviewRead | None

    @classmethod
    def build(cls, application: JobApplication, next_interview: Interview | None) -> Self:
        stored = _StoredFields.model_validate(application).model_dump()
        return cls(
            **stored,
            next_interview=next_interview and InterviewRead.model_validate(next_interview),
        )
