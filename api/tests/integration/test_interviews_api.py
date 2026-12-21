"""The HTTP side of Interviews. The rules are tested in the unit tests: here, only that each
endpoint is wired to its use case and answers with the right status code and body."""

import pytest

from tests.integration.conftest import register_and_login

DATE = "2026-12-10T18:00:00Z"
OTHER_DATE = "2026-12-11T18:00:00Z"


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
def schedule(client, headers):
    async def schedule_interview(application_url, date=DATE):
        return await client.post(
            f"{application_url}/interviews", json={"scheduled_at": date}, headers=headers
        )

    return schedule_interview


@pytest.fixture
async def interview(application, schedule) -> str:
    response = await schedule(application)
    return f"{application}/interviews/{response.json()['id']}"


async def test_create_returns_the_scheduled_interview(application, schedule):
    response = await schedule(application)

    assert response.status_code == 201
    body = response.json()
    assert body.keys() == {
        "id",
        "application_id",
        "scheduled_at",
        "status",
        "created_at",
        "updated_at",
        "allowed_statuses",
        "can_reschedule",
    }
    assert body["application_id"] == int(application.rsplit("/", 1)[1])
    assert (body["scheduled_at"], body["status"]) == (DATE, "scheduled")


async def test_first_interview_moves_the_application_and_publishes_it(
    client, headers, application, schedule, published_events
):
    await schedule(application)

    response = await client.get(application, headers=headers)
    assert response.json()["status"] == "interviewing"
    data = published_events.events[-1].data
    assert (data.from_status, data.to_status) == ("applied", "interviewing")


async def test_create_in_a_closed_application_returns_409(new_application, schedule):
    response = await schedule(await new_application("rejected"))

    assert response.status_code == 409
    assert response.json() == {
        "code": "application_closed",
        "detail": "Cannot schedule an interview: the job application is rejected",
    }


async def test_create_without_time_zone_returns_422(application, schedule):
    response = await schedule(application, "2026-12-10T18:00:00")

    assert response.status_code == 422


async def test_list_returns_only_the_interviews_of_the_application_by_date(
    client, headers, new_application, schedule
):
    application, other = await new_application(), await new_application()
    await schedule(application, OTHER_DATE)
    await schedule(application, DATE)
    await schedule(other)

    response = await client.get(f"{application}/interviews", headers=headers)
    other_response = await client.get(f"{other}/interviews", headers=headers)

    assert response.status_code == 200
    # Both lists: with only one, an endpoint that filters by the wrong id could get it right
    # by chance, if that id happened to be the same number.
    assert len(other_response.json()) == 1
    assert [item["scheduled_at"] for item in response.json()] == [DATE, OTHER_DATE]


async def test_get_returns_the_interview(client, headers, interview):
    response = await client.get(interview, headers=headers)

    assert response.status_code == 200
    assert response.json()["scheduled_at"] == DATE


async def test_patch_updates_only_sent_fields(client, headers, interview):
    response = await client.patch(interview, json={"status": "completed"}, headers=headers)

    assert response.status_code == 200
    body = response.json()
    assert (body["status"], body["scheduled_at"]) == ("completed", DATE)


async def test_each_interview_says_what_it_allows(client, headers, application, interview):
    actions = ("allowed_statuses", "can_reschedule")
    scheduled = (await client.get(interview, headers=headers)).json()
    completed = (
        await client.patch(interview, json={"status": "completed"}, headers=headers)
    ).json()
    await client.patch(application, json={"status": "rejected"}, headers=headers)
    [closed] = (await client.get(f"{application}/interviews", headers=headers)).json()

    assert [scheduled[key] for key in actions] == [["completed", "cancelled"], True]
    assert [completed[key] for key in actions] == [["scheduled"], False]
    # A closed Job Application never schedules again.
    assert [closed[key] for key in actions] == [[], False]


async def test_patch_that_breaks_a_rule_returns_409(client, headers, interview):
    await client.patch(interview, json={"status": "completed"}, headers=headers)

    response = await client.patch(interview, json={"scheduled_at": OTHER_DATE}, headers=headers)

    assert response.status_code == 409
    assert response.json() == {
        "code": "interview_not_scheduled",
        "detail": "Cannot reschedule an interview that is completed",
    }


async def test_patch_with_null_returns_422(client, headers, interview):
    response = await client.patch(interview, json={"status": None}, headers=headers)

    assert response.status_code == 422


async def test_interview_is_not_found_under_another_application(
    client, headers, interview, new_application
):
    other = await new_application()
    interview_id = interview.rsplit("/", 1)[1]

    response = await client.get(f"{other}/interviews/{interview_id}", headers=headers)

    assert response.status_code == 404


# Postgres ids are 32-bit: a number outside that range doesn't fit in the query.
TOO_BIG = 2**31
TOO_SMALL = -(2**31) - 1


@pytest.mark.parametrize("number", [TOO_BIG, TOO_SMALL])
@pytest.mark.parametrize(
    ("method", "path", "body"),
    [
        ("POST", "/applications/{big}/interviews", {"scheduled_at": DATE}),
        ("GET", "/applications/{big}/interviews", None),
        ("GET", "/applications/{big}/interviews/1", None),
        ("GET", "/applications/1/interviews/{big}", None),
        ("PATCH", "/applications/{big}/interviews/1", {"status": "completed"}),
        ("PATCH", "/applications/1/interviews/{big}", {"status": "completed"}),
    ],
)
async def test_ids_that_do_not_fit_in_the_database_return_422(
    client, headers, method, path, body, number
):
    response = await client.request(method, path.format(big=number), json=body, headers=headers)

    assert response.status_code == 422


async def test_the_biggest_id_is_valid_and_not_found(client, headers):
    biggest = TOO_BIG - 1

    response = await client.get(f"/applications/{biggest}/interviews/{biggest}", headers=headers)

    assert response.status_code == 404


REQUESTS = pytest.mark.parametrize(
    ("method", "path", "body"),
    [
        ("POST", "{application}/interviews", {"scheduled_at": DATE}),
        ("GET", "{application}/interviews", None),
        ("GET", "{interview}", None),
        ("PATCH", "{interview}", {"status": "completed"}),
    ],
    ids=["create", "list", "get", "update"],
)


@REQUESTS
async def test_other_users_interviews_are_not_found(
    client, application, interview, method, path, body
):
    stranger = await register_and_login(client, email="otro@example.com")
    url = path.format(application=application, interview=interview)

    response = await client.request(method, url, json=body, headers=stranger)

    assert response.status_code == 404


@REQUESTS
async def test_interviews_require_authentication(client, method, path, body):
    url = path.format(application="/applications/1", interview="/applications/1/interviews/1")

    response = await client.request(method, url, json=body)

    assert response.status_code == 401
