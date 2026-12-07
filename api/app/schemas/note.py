from datetime import datetime
from typing import Annotated

from pydantic import BaseModel, ConfigDict, StringConstraints

from app.schemas.patch import not_sent

# Long enough for the notes of a whole call, but with a ceiling on what gets stored.
# Defined once and shared by Create and Update.
NoteBody = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=10_000)]


class NoteCreate(BaseModel):
    model_config = ConfigDict(
        json_schema_extra={
            "examples": [{"body": "Call with Maria (recruiter): 80-90k range, team uses FastAPI."}]
        }
    )

    body: NoteBody


class NoteUpdate(BaseModel):
    """PATCH body: only the fields sent are applied."""

    model_config = ConfigDict(json_schema_extra={"examples": [{"body": "Next step: tech call"}]})

    body: NoteBody = not_sent()


class NoteRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    application_id: int
    body: str
    created_at: datetime
    updated_at: datetime
