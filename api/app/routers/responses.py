"""Error responses for the OpenAPI document, built from the same table that answers them.

    @router.patch(..., responses=error_responses(JobApplicationNotFoundError))

The status and the code come from core/errors.HTTP_ERRORS, so the docs can't say one
thing while the handler does another.
"""

from collections import defaultdict
from typing import Any

from app.core.errors import HTTP_ERRORS
from app.schemas.errors import ErrorResponse, ValidationErrorResponse
from app.services.exceptions import DomainError, NotAuthenticatedError

# FastAPI's `responses=` format: {status: {"model": ..., "description": ...}}.
Responses = dict[int | str, dict[str, Any]]


def error_responses(*errors: type[DomainError]) -> Responses:
    codes_by_status: dict[int, list[str]] = defaultdict(list)
    for error in errors:
        http = HTTP_ERRORS[error]
        codes_by_status[http.status_code].append(http.code)
    return {
        status: {"model": ErrorResponse, "description": _list_codes(codes)}
        for status, codes in codes_by_status.items()
    }


def _list_codes(codes: list[str]) -> str:
    return "Code: " + ", ".join(f"`{code}`" for code in codes)


# Replaces the 422 that FastAPI adds on its own, which documents its default body.
VALIDATION_ERROR: Responses = {
    422: {
        "model": ValidationErrorResponse,
        "description": "Code: `validation_error`. The request doesn't match the schema; "
        "`errors` says where and why.",
    }
}

# For routers where every endpoint needs a token and has something to validate.
PROTECTED: Responses = {**error_responses(NotAuthenticatedError), **VALIDATION_ERROR}
