from typing import Annotated

from fastapi import Path

# The ids are Postgres integers (32 bits). A number outside them would reach the database and
# fail there as a 500, so it's rejected here as any other invalid input (422).
PathId = Annotated[int, Path(ge=1, le=2**31 - 1)]
