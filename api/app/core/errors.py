"""Translation of errors into HTTP responses, all with the same body (schemas/errors.py).

Four sources of errors, one shape:
- DomainError: business rules, raised by services that don't know about HTTP.
- StarletteHTTPException: the framework's own (unknown route, wrong method).
- RequestValidationError: the request doesn't match the schema (Pydantic).
- Any other exception: a bug. 500, without telling the client what happened.
"""

from http import HTTPStatus
from typing import NamedTuple

from fastapi import FastAPI, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

from app.schemas.errors import ErrorResponse, FieldError, ValidationErrorResponse
from app.services.exceptions import (
    ApplicationClosedError,
    DomainError,
    EmailAlreadyRegisteredError,
    InterviewNotFoundError,
    InterviewNotScheduledError,
    InvalidCredentialsError,
    InvalidStatusTransitionError,
    JobApplicationNotFoundError,
    NotAuthenticatedError,
    NoteNotFoundError,
)


class HttpError(NamedTuple):
    status_code: int
    code: str


# The codes are part of the API contract: clients compare against them, so renaming a
# class must not change them. That's why they're written here and not derived from the
# class name. The domain decides WHAT happened; this table decides how HTTP says it.
HTTP_ERRORS: dict[type[DomainError], HttpError] = {
    ApplicationClosedError: HttpError(status.HTTP_409_CONFLICT, "application_closed"),
    EmailAlreadyRegisteredError: HttpError(status.HTTP_409_CONFLICT, "email_already_registered"),
    InterviewNotScheduledError: HttpError(status.HTTP_409_CONFLICT, "interview_not_scheduled"),
    InvalidStatusTransitionError: HttpError(status.HTTP_409_CONFLICT, "invalid_status_transition"),
    InvalidCredentialsError: HttpError(status.HTTP_401_UNAUTHORIZED, "invalid_credentials"),
    NotAuthenticatedError: HttpError(status.HTTP_401_UNAUTHORIZED, "not_authenticated"),
    InterviewNotFoundError: HttpError(status.HTTP_404_NOT_FOUND, "interview_not_found"),
    JobApplicationNotFoundError: HttpError(status.HTTP_404_NOT_FOUND, "job_application_not_found"),
    NoteNotFoundError: HttpError(status.HTTP_404_NOT_FOUND, "note_not_found"),
}
# A DomainError someone forgot to add to the table: still the right shape, never a 500.
_UNMAPPED = HttpError(status.HTTP_400_BAD_REQUEST, "domain_error")


def _error_response(
    status_code: int, body: ErrorResponse, headers: dict[str, str] | None = None
) -> JSONResponse:
    if status_code == status.HTTP_401_UNAUTHORIZED:
        # RFC 6750: a 401 from a Bearer scheme must say how to authenticate.
        headers = {**(headers or {}), "WWW-Authenticate": "Bearer"}
    return JSONResponse(status_code=status_code, content=body.model_dump(), headers=headers)


async def domain_error_handler(_: Request, exc: Exception) -> JSONResponse:
    error = HTTP_ERRORS.get(type(exc), _UNMAPPED)
    return _error_response(error.status_code, ErrorResponse(code=error.code, detail=str(exc)))


async def http_exception_handler(_: Request, exc: Exception) -> JSONResponse:
    assert isinstance(exc, StarletteHTTPException)
    # "Method Not Allowed" -> "method_not_allowed": the standard phrase is already stable.
    code = HTTPStatus(exc.status_code).phrase.lower().replace(" ", "_")
    body = ErrorResponse(code=code, detail=str(exc.detail))
    return _error_response(exc.status_code, body, exc.headers)


async def validation_error_handler(_: Request, exc: Exception) -> JSONResponse:
    assert isinstance(exc, RequestValidationError)
    # Only where and what. FastAPI's default also returns `input` (what the client sent,
    # passwords included) and `ctx`: never echo request data back in an error.
    errors = [FieldError(loc=e["loc"], msg=e["msg"], type=e["type"]) for e in exc.errors()]
    body = ValidationErrorResponse(code="validation_error", detail="Invalid request", errors=errors)
    return _error_response(status.HTTP_422_UNPROCESSABLE_ENTITY, body)


async def unhandled_error_handler(_: Request, __: Exception) -> JSONResponse:
    # No logging here: Starlette re-raises the exception after this response is sent, and
    # uvicorn logs it with its traceback. The client only learns that something failed.
    body = ErrorResponse(code="internal_error", detail="Internal server error")
    return _error_response(status.HTTP_500_INTERNAL_SERVER_ERROR, body)


def register_exception_handlers(app: FastAPI) -> None:
    app.add_exception_handler(DomainError, domain_error_handler)
    app.add_exception_handler(StarletteHTTPException, http_exception_handler)
    app.add_exception_handler(RequestValidationError, validation_error_handler)
    app.add_exception_handler(Exception, unhandled_error_handler)
