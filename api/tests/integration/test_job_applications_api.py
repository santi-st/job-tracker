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


async def test_patch_with_invalid_status_transition_returns_409(client):
    headers = await register_and_login(client)
    created = (await client.post("/applications", json=NEW_APPLICATION, headers=headers)).json()

    response = await client.patch(
        f"/applications/{created['id']}", json={"status": "offer"}, headers=headers
    )

    assert response.status_code == 409
    assert response.json() == {"detail": "Cannot change status from applied to offer"}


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
