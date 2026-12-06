"""The OpenAPI document tells the truth about the API: what each endpoint can answer.

Tests on the generated document (app.openapi()), no database. Swagger at /docs is built
from it, and so would be any generated client.
"""

import pytest

from app.main import app

ERROR_REF = "#/components/schemas/ErrorResponse"
VALIDATION_REF = "#/components/schemas/ValidationErrorResponse"


@pytest.fixture(scope="module")
def spec() -> dict:
    return app.openapi()


def operations(spec: dict):
    for path, methods in spec["paths"].items():
        for method, operation in methods.items():
            yield f"{method.upper()} {path}", operation


def schema_ref(response: dict) -> str:
    return response["content"]["application/json"]["schema"]["$ref"]


def test_every_endpoint_explains_what_it_does(spec):
    missing = [name for name, op in operations(spec) if not op.get("description")]

    assert missing == []


def test_every_error_response_documents_the_error_body(spec):
    wrong = [
        f"{name} {status}"
        for name, op in operations(spec)
        for status, response in op["responses"].items()
        if status.startswith(("4", "5"))
        and schema_ref(response) != (VALIDATION_REF if status == "422" else ERROR_REF)
    ]

    assert wrong == []


def test_fastapi_default_validation_error_is_gone(spec):
    # It describes {"detail": [...]}, a body this API no longer sends.
    assert "HTTPValidationError" not in spec["components"]["schemas"]


def test_every_protected_endpoint_documents_the_401(spec):
    undocumented = [
        name for name, op in operations(spec) if op.get("security") and "401" not in op["responses"]
    ]

    assert undocumented == []


@pytest.mark.parametrize(
    ("operation", "status", "code"),
    [
        ("POST /auth/register", "409", "email_already_registered"),
        ("POST /auth/login", "401", "invalid_credentials"),
        ("GET /auth/me", "401", "not_authenticated"),
        ("GET /applications/{application_id}", "404", "job_application_not_found"),
        ("PATCH /applications/{application_id}", "409", "invalid_status_transition"),
        ("POST /applications/{application_id}/interviews", "409", "application_closed"),
        (
            "PATCH /applications/{application_id}/interviews/{interview_id}",
            "404",
            "interview_not_found",
        ),
        (
            "PATCH /applications/{application_id}/interviews/{interview_id}",
            "409",
            "interview_not_scheduled",
        ),
    ],
)
def test_each_error_lists_the_codes_it_can_carry(spec, operation, status, code):
    responses = dict(operations(spec))[operation]["responses"]

    assert f"`{code}`" in responses[status]["description"]


def test_endpoints_without_that_error_do_not_document_it(spec):
    # Listing every endpoint never fails with 404: a document that says so is noise.
    responses = dict(operations(spec))["GET /applications"]["responses"]

    assert "404" not in responses


@pytest.mark.parametrize(
    "schema", ["UserCreate", "JobApplicationCreate", "JobApplicationUpdate", "InterviewCreate"]
)
def test_request_bodies_come_with_an_example(spec, schema):
    assert spec["components"]["schemas"][schema].get("examples")
