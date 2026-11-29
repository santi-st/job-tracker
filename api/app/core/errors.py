"""Traducción de errores de negocio a respuestas HTTP.

Los services levantan DomainError sin saber de HTTP; acá se decide el código.
El body mantiene el formato default de FastAPI: {"detail": "..."}.
"""

from fastapi import FastAPI, Request, status
from fastapi.responses import JSONResponse

from app.services.exceptions import (
    DomainError,
    EmailAlreadyRegisteredError,
    InvalidCredentialsError,
    JobApplicationNotFoundError,
    NotAuthenticatedError,
)

_STATUS_BY_ERROR: dict[type[DomainError], int] = {
    EmailAlreadyRegisteredError: status.HTTP_409_CONFLICT,
    InvalidCredentialsError: status.HTTP_401_UNAUTHORIZED,
    NotAuthenticatedError: status.HTTP_401_UNAUTHORIZED,
    JobApplicationNotFoundError: status.HTTP_404_NOT_FOUND,
}


async def domain_error_handler(_: Request, exc: Exception) -> JSONResponse:
    status_code = _STATUS_BY_ERROR.get(type(exc), status.HTTP_400_BAD_REQUEST)
    # RFC 6750: un 401 de un esquema Bearer debe decir cómo autenticarse.
    headers = {"WWW-Authenticate": "Bearer"} if status_code == 401 else None
    return JSONResponse(status_code=status_code, content={"detail": str(exc)}, headers=headers)


def register_exception_handlers(app: FastAPI) -> None:
    app.add_exception_handler(DomainError, domain_error_handler)
