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

from app.models.job_application import ApplicationStatus

_http_url = TypeAdapter(HttpUrl)


def _validate_http_url(value: str) -> str:
    # Valida que sea una URL http(s) pero conserva el string tal cual lo mandó el
    # usuario (HttpUrl lo normalizaría, por ejemplo agregando "/" al final).
    _http_url.validate_python(value)
    return value


# Restricciones definidas una sola vez y compartidas por Create y Update.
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
    """Body del PATCH: todos los campos son opcionales y solo se aplican los enviados."""

    company: CompanyName | None = None
    position: PositionTitle | None = None
    status: ApplicationStatus | None = None
    job_url: JobUrl | None = None

    @model_validator(mode="after")
    def _reject_null_for_required_fields(self) -> Self:
        # "No mandar el campo" (no cambiarlo) es distinto de mandarlo en null.
        # job_url puede volver a null; los demás campos no.
        for field in ("company", "position", "status"):
            if field in self.model_fields_set and getattr(self, field) is None:
                raise ValueError(f"{field} cannot be null")
        return self


class JobApplicationFilters(BaseModel):
    """Query params del listado."""

    status: ApplicationStatus | None = None
    limit: int = Field(default=50, ge=1, le=100)
    offset: int = Field(default=0, ge=0)


class JobApplicationRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    company: str
    position: str
    status: ApplicationStatus
    job_url: str | None
    created_at: datetime
    updated_at: datetime
