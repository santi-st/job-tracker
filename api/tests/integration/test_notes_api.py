"""The HTTP side of Notes. The rules are tested in the unit tests: here, only that each
endpoint is wired to its use case and answers with the right status code and body."""

import pytest

from tests.integration.conftest import register_and_login


@pytest.fixture
async def headers(client):
    return await register_and_login(client)


@pytest.fixture
async def new_application(client, headers):
    async def create(status="applied") -> str:
        body = {"company": "Acme", "position": "Backend Engineer", "status": status}
        response = await client.post("/applications", json=body, headers=headers)
        return f"/applications/{response.json()['id']}"

    return create


@pytest.fixture
async def application(new_application) -> str:
    return await new_application()


@pytest.fixture
def write(client, headers):
    async def write_note(application_url, body="First call with the recruiter"):
        return await client.post(f"{application_url}/notes", json={"body": body}, headers=headers)

    return write_note


@pytest.fixture
async def note(application, write) -> str:
    response = await write(application)
    return f"{application}/notes/{response.json()['id']}"


async def test_create_returns_the_note(application, write):
    response = await write(application, body="  Salary 80-90k  ")

    assert response.status_code == 201
    body = response.json()
    assert body.keys() == {"id", "application_id", "body", "created_at", "updated_at"}
    assert body["body"] == "Salary 80-90k"  # surrounding spaces are dropped


async def test_create_in_a_rejected_application_is_allowed(new_application, write):
    response = await write(await new_application("rejected"), body="They wanted more Go")

    assert response.status_code == 201


@pytest.mark.parametrize("body", ["", "   ", "x" * 10_001])
async def test_create_rejects_an_empty_or_huge_body(application, write, body):
    response = await write(application, body=body)

    assert response.status_code == 422


async def test_list_shows_the_newest_note_first(client, headers, application, write):
    await write(application, body="First call")
    await write(application, body="Second call")

    response = await client.get(f"{application}/notes", headers=headers)

    assert [note["body"] for note in response.json()] == ["Second call", "First call"]


async def test_get_returns_the_note(client, headers, note):
    response = await client.get(note, headers=headers)

    assert (response.status_code, response.json()["body"]) == (
        200,
        "First call with the recruiter",
    )


async def test_patch_changes_the_body(client, headers, note):
    response = await client.patch(note, json={"body": "Next: tech call"}, headers=headers)

    assert (response.status_code, response.json()["body"]) == (200, "Next: tech call")


async def test_an_empty_patch_keeps_the_note(client, headers, note):
    response = await client.patch(note, json={}, headers=headers)

    assert (response.status_code, response.json()["body"]) == (
        200,
        "First call with the recruiter",
    )


async def test_patch_rejects_a_null_body(client, headers, note):
    response = await client.patch(note, json={"body": None}, headers=headers)

    assert response.status_code == 422


async def test_delete_removes_the_note(client, headers, note):
    response = await client.delete(note, headers=headers)

    assert response.status_code == 204
    assert (await client.get(note, headers=headers)).status_code == 404


async def test_another_users_note_is_not_found(client, note):
    stranger = await register_and_login(client, email="otro@example.com")

    response = await client.get(note, headers=stranger)

    assert response.status_code == 404
    assert response.json()["code"] == "note_not_found"


async def test_notes_of_another_users_application_are_not_found(client, application):
    stranger = await register_and_login(client, email="otro@example.com")

    response = await client.get(f"{application}/notes", headers=stranger)

    assert response.json()["code"] == "job_application_not_found"


async def test_deleting_the_application_deletes_its_notes(client, headers, application, note):
    await client.delete(application, headers=headers)

    assert (await client.get(note, headers=headers)).status_code == 404


async def test_notes_need_a_token(client, application):
    response = await client.get(f"{application}/notes")

    assert response.status_code == 401
