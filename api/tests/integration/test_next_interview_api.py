"""`next_interview` in every response that returns a Job Application."""

from datetime import UTC, datetime

import pytest
from sqlalchemy import event

from app.core.deps import get_clock
from app.main import app
from tests.integration.conftest import register_and_login

PAST = "2026-12-01T18:00:00Z"
NOW = datetime(2026, 12, 5, 18, 0, tzinfo=UTC)
SOON = "2026-12-10T18:00:00Z"
LATER = "2026-12-20T18:00:00Z"

NEW_APPLICATION = {"company": "Acme", "position": "Backend Engineer"}


class FixedClock:
    def now(self) -> datetime:
        return NOW


@pytest.fixture
async def api(client):
    # A lambda: FastAPI would inspect the class's signature instead of just calling it.
    app.dependency_overrides[get_clock] = lambda: FixedClock()  # `client` clears the overrides
    client.headers.update(await register_and_login(client))
    return client


async def new_application(api, *dates) -> str:
    response = await api.post("/applications", json=NEW_APPLICATION)
    url = f"/applications/{response.json()['id']}"
    for date in dates:
        await api.post(f"{url}/interviews", json={"scheduled_at": date})
    return url


async def test_detail_shows_the_whole_next_interview(api):
    url = await new_application(api, LATER, SOON, PAST)
    [_, soon, _] = (await api.get(f"{url}/interviews")).json()

    response = await api.get(url)

    assert soon["scheduled_at"] == SOON
    # The stored fields: what the Interview allows is only on its own endpoints.
    assert response.json()["next_interview"].items() <= soon.items()


async def test_detail_keeps_the_other_fields(api):
    body = NEW_APPLICATION | {"status": "offer", "job_url": "https://acme.com/job"}
    created = (await api.post("/applications", json=body)).json()

    response = await api.get(f"/applications/{created['id']}")

    assert response.json() == created
    assert created.keys() == {
        "id",
        "company",
        "position",
        "status",
        "job_url",
        "created_at",
        "updated_at",
        "next_interview",
        "allowed_statuses",
    }
    assert body.items() <= created.items()


async def test_next_interview_is_null_without_upcoming_interviews(api):
    url = await new_application(api, PAST)

    assert (await api.get(url)).json()["next_interview"] is None


async def test_list_shows_the_next_interview_of_each_application(api):
    await new_application(api, LATER)
    await new_application(api)
    await new_application(api, LATER, SOON)

    items = (await api.get("/applications")).json()

    dates = [item["next_interview"] and item["next_interview"]["scheduled_at"] for item in items]
    assert dates == [SOON, None, LATER]  # newest application first


async def test_cancelling_the_next_interview_moves_on_to_the_following_one(api):
    url = await new_application(api, SOON, LATER)
    soon_id = (await api.get(url)).json()["next_interview"]["id"]

    await api.patch(f"{url}/interviews/{soon_id}", json={"status": "cancelled"})

    assert (await api.get(url)).json()["next_interview"]["scheduled_at"] == LATER


async def test_patch_shows_the_next_interview(api):
    url = await new_application(api, SOON)

    response = await api.patch(url, json={"company": "Globex"})

    assert response.json()["company"] == "Globex"
    assert response.json()["next_interview"]["scheduled_at"] == SOON


async def test_closing_the_application_removes_its_next_interview(api):
    url = await new_application(api, SOON)

    response = await api.patch(url, json={"status": "rejected"})

    assert response.json()["next_interview"] is None
    assert (await api.get(url)).json()["next_interview"] is None


async def test_listing_takes_the_same_queries_for_any_number_of_applications(api, session):
    queries = []

    def record(connection, cursor, statement, *args):
        # The `session` fixture adds SAVEPOINTs of its own, which don't exist in production.
        if statement.startswith("SELECT"):
            queries.append(statement)

    async def count_items_and_queries() -> tuple[int, int]:
        queries.clear()
        items = (await api.get("/applications")).json()
        return len(items), len(queries)

    await new_application(api, SOON)
    connection = (await session.connection()).sync_connection
    event.listen(connection, "before_cursor_execute", record)
    one, queries_for_one = await count_items_and_queries()
    for _ in range(4):
        await new_application(api, SOON)
    five, queries_for_five = await count_items_and_queries()
    event.remove(connection, "before_cursor_execute", record)

    assert (one, five) == (1, 5)
    assert queries_for_one == queries_for_five > 0


def test_docs_say_next_interview_is_always_present_and_may_be_null():
    schema = app.openapi()["components"]["schemas"]["JobApplicationRead"]

    assert "next_interview" in schema["required"]
    assert {"type": "null"} in schema["properties"]["next_interview"]["anyOf"]
