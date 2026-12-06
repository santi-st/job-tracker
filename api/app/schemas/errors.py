"""The body of every error response.

`code` is the stable part: clients branch on it. `detail` is for humans and may change.
"""

from pydantic import BaseModel


class FieldError(BaseModel):
    loc: list[str | int]
    msg: str
    type: str


class ErrorResponse(BaseModel):
    code: str
    detail: str


class ValidationErrorResponse(ErrorResponse):
    errors: list[FieldError]
