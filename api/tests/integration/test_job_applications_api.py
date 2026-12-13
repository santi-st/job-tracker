import pytest

from tests.integration.conftest import register_and_login

NEW_APPLICATION = {"company": "Acme", "position": "Backend Engineer"}


async def test_create_returns_the_application_with_default_status(client):
    headers = await register_and_login(client)

    response = await client.post("/applications", json=NEW_APPLICATION, headers=headers)

    assert response.status_code == 201
    assert response.json()["status"] == "applied"


async def test_create_publishes_application_created_event(client, published_events):
    headers = await register_and_login(client, email="ana@example.com")

    response = await client.post("/applications", json=NEW_APPLICATION, headers=headers)

    [event] = published_events.events
    assert event.type == "application.created"
    assert event.recipient.email == "ana@example.com"
    assert event.data.application_id == response.json()["id"]


async def test_list_filters_by_status(client):
    headers = await register_and_login(client)
    await client.post("/applications", json=NEW_APPLICATION, headers=headers)
    await client.post("/applications", json=NEW_APPLICATION | {"status": "offer"}, headers=headers)

    response = await client.get("/applications", params={"status": "offer"}, headers=headers)

    assert [item["status"] for item in response.json()] == ["offer"]


async def test_patch_updates_only_sent_fields(client):
    headers = await register_and_login(client)
    created = (await client.post("/applications", json=NEW_APPLICATION, headers=headers)).json()

    response = await client.patch(
        f"/applications/{created['id']}", json={"status": "interviewing"}, headers=headers
    )

    assert response.json()["status"] == "interviewing"
    assert response.json()["company"] == "Acme"


async def test_every_response_says_which_statuses_come_next(client):
    headers = await register_and_login(client)
    after_applied = [
        {"status": "interviewing", "is_final": False},
        {"status": "rejected", "is_final": True},
        {"status": "withdrawn", "is_final": True},
    ]

    created = (await client.post("/applications", json=NEW_APPLICATION, headers=headers)).json()
    detail = (await client.get(f"/applications/{created['id']}", headers=headers)).json()
    [listed] = (await client.get("/applications", headers=headers)).json()

    assert created["allowed_statuses"] == after_applied
    assert detail["allowed_statuses"] == after_applied
    assert listed["allowed_statuses"] == after_applied


async def test_patch_answers_with_the_options_of_the_new_status(client):
    headers = await register_and_login(client)
    created = (await client.post("/applications", json=NEW_APPLICATION, headers=headers)).json()

    response = await client.patch(
        f"/applications/{created['id']}", json={"status": "withdrawn"}, headers=headers
    )

    # Nowhere left to go: it's closed.
    assert response.json()["allowed_statuses"] == []


async def test_patch_with_invalid_status_transition_returns_409(client):
    headers = await register_and_login(client)
    created = (await client.post("/applications", json=NEW_APPLICATION, headers=headers)).json()

    response = await client.patch(
        f"/applications/{created['id']}", json={"status": "offer"}, headers=headers
    )

    assert response.status_code == 409
    assert response.json() == {
        "code": "invalid_status_transition",
        "detail": "Cannot change status from applied to offer",
    }


async def test_patch_publishes_status_changed_event_with_both_statuses(client, published_events):
    # Integration on purpose: the real repository mutates the object it receives, so
    # reading the previous status after saving would give the new one. A mock hides that.
    headers = await register_and_login(client)
    created = (await client.post("/applications", json=NEW_APPLICATION, headers=headers)).json()

    await client.patch(
        f"/applications/{created['id']}", json={"status": "interviewing"}, headers=headers
    )

    event = published_events.events[-1]
    assert event.model_dump(mode="json", include={"type", "data"}) == {
        "type": "application.status_changed",
        "data": {
            "application_id": created["id"],
            "company": "Acme",
            "position": "Backend Engineer",
            "from_status": "applied",
            "to_status": "interviewing",
        },
    }


async def test_delete_then_get_returns_404(client):
    headers = await register_and_login(client)
    created = (await client.post("/applications", json=NEW_APPLICATION, headers=headers)).json()

    delete_response = await client.delete(f"/applications/{created['id']}", headers=headers)
    get_response = await client.get(f"/applications/{created['id']}", headers=headers)

    assert delete_response.status_code == 204
    assert get_response.status_code == 404


async def test_other_users_application_is_not_found(client):
    owner_headers = await register_and_login(client, email="ana@example.com")
    created = (
        await client.post("/applications", json=NEW_APPLICATION, headers=owner_headers)
    ).json()
    stranger_headers = await register_and_login(client, email="otro@example.com")

    response = await client.get(f"/applications/{created['id']}", headers=stranger_headers)

    assert response.status_code == 404


async def test_applications_require_authentication(client):
    response = await client.get("/applications")

    assert response.status_code == 401


# Postgres ids are 32-bit: a number outside that range doesn't fit in the query.
TOO_BIG = 2**31
TOO_SMALL = -(2**31) - 1


@pytest.mark.parametrize("number", [TOO_BIG, TOO_SMALL])
@pytest.mark.parametrize(
    ("method", "body"), [("GET", None), ("PATCH", {"company": "Globex"}), ("DELETE", None)]
)
async def test_ids_that_do_not_fit_in_the_database_return_422(client, method, body, number):
    headers = await register_and_login(client)

    response = await client.request(method, f"/applications/{number}", json=body, headers=headers)

    assert response.status_code == 422


async def test_the_biggest_id_is_valid_and_not_found(client):
    headers = await register_and_login(client)

    response = await client.get(f"/applications/{TOO_BIG - 1}", headers=headers)

    assert response.status_code == 404


async def test_an_offset_that_does_not_fit_returns_422(client):
    # Without a limit it would reach Postgres, whose OFFSET is 64-bit, and fail as a 500.
    headers = await register_and_login(client)

    response = await client.get("/applications", params={"offset": 2**63}, headers=headers)

    assert response.status_code == 422


async def test_the_biggest_offset_is_valid_and_returns_an_empty_page(client):
    headers = await register_and_login(client)
    await client.post("/applications", json=NEW_APPLICATION, headers=headers)

    response = await client.get("/applications", params={"offset": TOO_BIG - 1}, headers=headers)

    assert (response.status_code, response.json()) == (200, [])
