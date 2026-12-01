"""Translation of business errors into HTTP responses.

Services raise DomainError without knowing about HTTP; the status code is decided here.
The body keeps FastAPI's default format: {"detail": "..."}.
"""

from fastapi import FastAPI, Request, status
from fastapi.responses import JSONResponse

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
)

_STATUS_BY_ERROR: dict[type[DomainError], int] = {
    ApplicationClosedError: status.HTTP_409_CONFLICT,
    EmailAlreadyRegisteredError: status.HTTP_409_CONFLICT,
    InterviewNotScheduledError: status.HTTP_409_CONFLICT,
    InvalidStatusTransitionError: status.HTTP_409_CONFLICT,
    InvalidCredentialsError: status.HTTP_401_UNAUTHORIZED,
    NotAuthenticatedError: status.HTTP_401_UNAUTHORIZED,
    InterviewNotFoundError: status.HTTP_404_NOT_FOUND,
    JobApplicationNotFoundError: status.HTTP_404_NOT_FOUND,
}


async def domain_error_handler(_: Request, exc: Exception) -> JSONResponse:
    status_code = _STATUS_BY_ERROR.get(type(exc), status.HTTP_400_BAD_REQUEST)
    # RFC 6750: a 401 from a Bearer scheme must say how to authenticate.
    headers = {"WWW-Authenticate": "Bearer"} if status_code == 401 else None
    return JSONResponse(status_code=status_code, content={"detail": str(exc)}, headers=headers)


def register_exception_handlers(app: FastAPI) -> None:
    app.add_exception_handler(DomainError, domain_error_handler)
