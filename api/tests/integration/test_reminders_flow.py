"""The whole reminders flow, across both services.

The Interview is created through the API, a worker round runs against the real test
database and sends to the REAL notifier container. It's the only test that checks the
Pydantic Event against the notifier's zod contract: they're written twice, by hand, and
a mismatch makes the notifier answer 400 (so the reminder isn't marked).
"""

import json
from datetime import UTC, datetime, timedelta

import httpx
import pytest
from sqlalchemy import select

from app.core.config import get_settings
from app.integrations.notifier_client import NotifierClient
from app.models.interview import Interview
from app.worker import run_round
from tests.integration.conftest import register_and_login

WINDOW = timedelta(hours=24)


class RecordingTransport(httpx.AsyncBaseTransport):
    """Sends for real, and keeps what went out and what came back."""

    def __init__(self) -> None:
        self._real = httpx.AsyncHTTPTransport()
        self.sent: list[tuple[dict, httpx.Response]] = []

    async def handle_async_request(self, request: httpx.Request) -> httpx.Response:
        response = await self._real.handle_async_request(request)
        await response.aread()
        self.sent.append((json.loads(request.content), response))
        return response

    async def aclose(self) -> None:
        await self._real.aclose()


@pytest.fixture
async def notifier() -> RecordingTransport:
    settings = get_settings()
    try:
        async with httpx.AsyncClient(base_url=settings.notifier_url, timeout=2) as client:
            await client.get("/health")
    except httpx.HTTPError:
        pytest.skip(f"The notifier isn't reachable at {settings.notifier_url}")
    return RecordingTransport()


@pytest.fixture
def sender(notifier) -> NotifierClient:
    settings = get_settings()
    return NotifierClient(
        base_url=settings.notifier_url,
        internal_token=settings.internal_token,
        timeout_seconds=settings.notifier_timeout_seconds,
        transport=notifier,
    )


@pytest.fixture
async def interview(real_client) -> dict:
    """An Interview two hours from now, created through the API like a User would."""
    headers = await register_and_login(real_client)
    application = await real_client.post(
        "/applications", json={"company": "Acme", "position": "Backend Engineer"}, headers=headers
    )
    soon = datetime.now(UTC) + timedelta(hours=2)
    path = f"/applications/{application.json()['id']}/interviews"
    response = await real_client.post(
        path, json={"scheduled_at": soon.isoformat()}, headers=headers
    )
    return {
        "id": response.json()["id"],
        "path": f"{path}/{response.json()['id']}",
        "headers": headers,
    }


async def notified(sessions, interview_id: int) -> bool:
    async with sessions() as other:
        return await other.scalar(select(Interview.notified).where(Interview.id == interview_id))


async def test_a_due_interview_is_reminded_and_marked(sessions, sender, notifier, interview):
    result = await run_round(sessions, sender, window=WINDOW)

    [(event, response)] = notifier.sent
    assert (result.sent, result.failed) == (1, 0)
    assert response.status_code == 202  # the notifier accepted the contract
    assert (event["type"], event["data"]["interview_id"]) == ("interview.reminder", interview["id"])
    assert await notified(sessions, interview["id"]) is True


async def test_a_reminded_interview_is_not_reminded_again(sessions, sender, notifier, interview):
    await run_round(sessions, sender, window=WINDOW)

    second = await run_round(sessions, sender, window=WINDOW)

    assert (second.sent, len(notifier.sent)) == (0, 1)


async def test_rescheduling_gets_a_new_reminder_with_a_new_id(
    real_client, sessions, sender, notifier, interview
):
    await run_round(sessions, sender, window=WINDOW)
    later = datetime.now(UTC) + timedelta(hours=5)
    await real_client.patch(
        interview["path"], json={"scheduled_at": later.isoformat()}, headers=interview["headers"]
    )

    again = await run_round(sessions, sender, window=WINDOW)

    [(first, _), (second, response)] = notifier.sent
    assert (again.sent, response.status_code) == (1, 202)
    assert second["event_id"] != first["event_id"]
    assert await notified(sessions, interview["id"]) is True
