"""Events from requests, across both services: API -> outbox -> relay -> REAL notifier.

Also the only check of `application.created` and `application.status_changed` against
the notifier's zod contract (the reminders flow covers `interview.reminder`).
"""

import pytest
from sqlalchemy import select

from app.core.deps import get_event_publisher
from app.main import app
from app.models import OutboxEvent
from app.worker import run_relay_round
from tests.integration.conftest import register_and_login

BATCH_SIZE = 100
MAX_ATTEMPTS = 10


@pytest.fixture
def outbox_client(real_client):
    """`real_client` with the real publisher (the outbox), not the recording fake."""
    app.dependency_overrides.pop(get_event_publisher)
    return real_client


async def relay(sessions, sender):
    return await run_relay_round(sessions, sender, batch_size=BATCH_SIZE, max_attempts=MAX_ATTEMPTS)


async def unsent(sessions) -> list[OutboxEvent]:
    async with sessions() as other:
        return list(await other.scalars(select(OutboxEvent).where(OutboxEvent.sent_at.is_(None))))


async def test_events_from_requests_reach_the_notifier(outbox_client, sessions, sender, notifier):
    headers = await register_and_login(outbox_client)
    created = await outbox_client.post(
        "/applications", json={"company": "Acme", "position": "Backend Engineer"}, headers=headers
    )
    await outbox_client.patch(
        f"/applications/{created.json()['id']}", json={"status": "rejected"}, headers=headers
    )

    result = await relay(sessions, sender)

    assert [(body["type"], response.status_code) for body, response in notifier.sent] == [
        ("application.created", 202),
        ("application.status_changed", 202),
    ]
    assert (result.sent, result.failed) == (2, 0)
    assert await unsent(sessions) == []


async def test_a_delivered_event_is_not_sent_again(outbox_client, sessions, sender, notifier):
    headers = await register_and_login(outbox_client)
    await outbox_client.post(
        "/applications", json={"company": "Acme", "position": "Dev"}, headers=headers
    )
    await relay(sessions, sender)

    second = await relay(sessions, sender)

    assert len(notifier.sent) == 1
    assert (second.sent, second.failed) == (0, 0)
