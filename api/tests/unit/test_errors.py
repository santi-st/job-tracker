"""Every error leaves the API with the same shape: {"code", "detail"} (+ "errors" on 422).

A minimal app with only the exception handlers and a few routes that fail on purpose:
no database, no real routers.
"""

import httpx
import pytest
from fastapi import FastAPI
from pydantic import BaseModel

from app.core.errors import HTTP_ERRORS, register_exception_handlers
from app.services.exceptions import (
    DomainError,
    InvalidCredentialsError,
    InvalidStatusTransitionError,
    JobApplicationNotFoundError,
)


class Credentials(BaseModel):
    email: str
    password: str


class UnmappedError(DomainError):
    def __init__(self) -> None:
        super().__init__("Something the table doesn't know")


def make_app() -> FastAPI:
    app = FastAPI()
    register_exception_handlers(app)

    @app.get("/not-found")
    async def not_found() -> None:
        raise JobApplicationNotFoundError(7)

    @app.get("/transition")
    async def transition() -> None:
        raise InvalidStatusTransitionError("applied", "offer")

    @app.get("/credentials")
    async def credentials() -> None:
        raise InvalidCredentialsError()

    @app.get("/unmapped")
    async def unmapped() -> None:
        raise UnmappedError()

    @app.post("/login")
    async def login(body: Credentials) -> None:
        return None

    @app.get("/boom")
    async def boom() -> None:
        raise RuntimeError("secret detail")

    return app


def test_every_domain_error_has_a_status_and_a_code():
    # A new DomainError without an entry would silently become a generic 400.
    # UnmappedError, defined in this file on purpose, is the only exception allowed.
    declared = {cls for cls in DomainError.__subclasses__() if cls is not UnmappedError}

    assert declared == set(HTTP_ERRORS)


@pytest.fixture
async def client():
    # raise_app_exceptions=False: an unhandled error must become a 500 response, as it
    # would under uvicorn, instead of exploding inside the test.
    transport = httpx.ASGITransport(app=make_app(), raise_app_exceptions=False)
    async with httpx.AsyncClient(transport=transport, base_url="http://test") as http_client:
        yield http_client


async def test_domain_error_has_its_status_code_and_message(client):
    response = await client.get("/not-found")

    assert response.status_code == 404
    assert response.json() == {
        "code": "job_application_not_found",
        "detail": "Job application 7 not found",
    }


async def test_each_domain_error_has_its_own_code(client):
    response = await client.get("/transition")

    assert response.status_code == 409
    assert response.json()["code"] == "invalid_status_transition"


async def test_domain_401_tells_how_to_authenticate(client):
    response = await client.get("/credentials")

    assert response.status_code == 401
    assert response.json()["code"] == "invalid_credentials"
    assert response.headers["WWW-Authenticate"] == "Bearer"


async def test_domain_error_missing_from_the_table_is_a_generic_400(client):
    response = await client.get("/unmapped")

    assert response.status_code == 400
    assert response.json() == {"code": "domain_error", "detail": "Something the table doesn't know"}


async def test_unknown_route_has_the_same_shape(client):
    response = await client.get("/nope")

    assert response.status_code == 404
    assert response.json() == {"code": "not_found", "detail": "Not Found"}


async def test_wrong_method_has_the_same_shape(client):
    response = await client.delete("/not-found")

    assert response.status_code == 405
    assert response.json() == {"code": "method_not_allowed", "detail": "Method Not Allowed"}


async def test_validation_error_lists_each_field(client):
    response = await client.post("/login", json={"email": "ana@example.com"})

    assert response.status_code == 422
    assert response.json() == {
        "code": "validation_error",
        "detail": "Invalid request",
        "errors": [{"loc": ["body", "password"], "msg": "Field required", "type": "missing"}],
    }


async def test_validation_error_never_echoes_what_was_sent(client):
    # FastAPI's default 422 repeats the input: here, the password.
    response = await client.post("/login", json={"email": "ana@example.com", "password": 123})

    assert response.status_code == 422
    assert "123" not in response.text


async def test_malformed_json_is_a_validation_error(client):
    response = await client.post(
        "/login", content="{bad", headers={"Content-Type": "application/json"}
    )

    assert response.status_code == 422
    assert response.json()["errors"][0]["type"] == "json_invalid"


async def test_unhandled_error_is_a_json_500_without_its_message(client):
    response = await client.get("/boom")

    assert response.status_code == 500
    assert response.json() == {"code": "internal_error", "detail": "Internal server error"}
