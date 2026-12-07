"""The whole reminders flow, across both services.

The Interview is created through the API. A reminder round queues the Reminder in the
outbox, and a relay round sends it to the REAL notifier container. It checks the
Pydantic Event against the notifier's zod contract: they're written twice, by hand, and a
mismatch makes the notifier answer 400.
"""

from datetime import UTC, datetime, timedelta

import pytest
from sqlalchemy import func, select, update

from app.integrations.notifier_client import NotifierClient
from app.models import OutboxEvent
from app.models.interview import Interview
from app.worker import run_relay_round, run_reminder_round
from tests.integration.conftest import register_and_login

WINDOW = timedelta(hours=24)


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


async def remind_and_relay(sessions, sender) -> int:
    """One reminder round, then one relay round: what the worker's two loops do."""
    queued = await run_reminder_round(sessions, window=WINDOW)
    await run_relay_round(sessions, sender, batch_size=100, max_attempts=15)
    return queued


async def test_a_due_interview_is_reminded_and_marked(sessions, sender, notifier, interview):
    queued = await remind_and_relay(sessions, sender)

    [(event, response)] = notifier.sent
    assert queued == 1
    assert response.status_code == 202  # the notifier accepted the contract
    assert (event["type"], event["data"]["interview_id"]) == ("interview.reminder", interview["id"])
    assert await notified(sessions, interview["id"]) is True


async def test_a_reminded_interview_is_not_reminded_again(sessions, sender, notifier, interview):
    await remind_and_relay(sessions, sender)

    queued_again = await remind_and_relay(sessions, sender)

    assert (queued_again, len(notifier.sent)) == (0, 1)


async def test_rescheduling_gets_a_new_reminder_with_a_new_id(
    real_client, sessions, sender, notifier, interview
):
    await remind_and_relay(sessions, sender)
    later = datetime.now(UTC) + timedelta(hours=5)
    await real_client.patch(
        interview["path"], json={"scheduled_at": later.isoformat()}, headers=interview["headers"]
    )

    queued_again = await remind_and_relay(sessions, sender)

    [(first, _), (second, response)] = notifier.sent
    assert (queued_again, response.status_code) == (1, 202)
    assert second["event_id"] != first["event_id"]
    assert await notified(sessions, interview["id"]) is True


async def test_a_reminder_is_not_lost_while_the_notifier_is_down(
    sessions, sender, notifier, interview
):
    # The old "send, then mark" kept retrying by itself; now the outbox has to.
    await run_reminder_round(sessions, window=WINDOW)
    down = NotifierClient(
        base_url="http://notifier-is-down.invalid", internal_token="x", timeout_seconds=1
    )
    failed = await run_relay_round(sessions, down, batch_size=100, max_attempts=15)

    # Delivered once the notifier is back, as soon as its retry is due.
    async with sessions() as session:
        await session.execute(update(OutboxEvent).values(next_attempt_at=func.now()))
        await session.commit()
    delivered = await run_relay_round(sessions, sender, batch_size=100, max_attempts=15)

    assert (failed.failed, delivered.sent) == (1, 1)
    assert [event["type"] for event, _ in notifier.sent] == ["interview.reminder"]
