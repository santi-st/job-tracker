from typing import Annotated

from fastapi import Path

from app.schemas.limits import MAX_DB_INT

# An id in the URL: positive, and small enough for a Postgres integer.
PathId = Annotated[int, Path(ge=1, le=MAX_DB_INT)]
