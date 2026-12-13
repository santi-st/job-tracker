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
)

from app.models.interview import Interview
from app.models.job_application import ApplicationStatus, JobApplication
from app.schemas.interview import InterviewRead
from app.schemas.limits import MAX_DB_INT
from app.schemas.patch import not_sent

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
    model_config = ConfigDict(
        json_schema_extra={
            "examples": [
                {
                    "company": "Acme",
                    "position": "Senior Python Engineer",
                    "job_url": "https://acme.example/jobs/42",
                }
            ]
        }
    )

    company: CompanyName
    position: PositionTitle
    status: ApplicationStatus = ApplicationStatus.APPLIED
    job_url: JobUrl | None = None


class JobApplicationUpdate(BaseModel):
    """PATCH body: every field is optional and only the ones sent are applied.

    Read it with `model_dump(exclude_unset=True)`: a field left out isn't in the result.
    """

    model_config = ConfigDict(json_schema_extra={"examples": [{"status": "interviewing"}]})

    company: CompanyName = not_sent()
    position: PositionTitle = not_sent()
    status: ApplicationStatus = not_sent()
    # The only one that can go back to null (the posting was removed, for example).
    job_url: JobUrl | None = None


class JobApplicationFilters(BaseModel):
    """Query params for the list endpoint."""

    status: ApplicationStatus | None = None
    limit: int = Field(default=50, ge=1, le=100)
    # Postgres' OFFSET is 64-bit, but no list gets past a 32-bit id anyway.
    offset: int = Field(default=0, ge=0, le=MAX_DB_INT)


class _StoredFields(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    company: str
    position: str
    status: ApplicationStatus
    job_url: str | None
    created_at: datetime
    updated_at: datetime


class StatusOptionRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    status: ApplicationStatus
    is_final: bool = Field(description="Whether the Status can't be changed again after it.")


class JobApplicationRead(_StoredFields):
    next_interview: InterviewRead | None
    allowed_statuses: list[StatusOptionRead] = Field(
        description="The Statuses it can change to now. Empty once it's closed."
    )

    @classmethod
    def build(
        cls,
        application: JobApplication,
        next_interview: Interview | None,
        allowed_statuses: list[StatusOptionRead],
    ) -> Self:
        stored = _StoredFields.model_validate(application).model_dump()
        return cls(
            **stored,
            next_interview=next_interview and InterviewRead.model_validate(next_interview),
            allowed_statuses=allowed_statuses,
        )
