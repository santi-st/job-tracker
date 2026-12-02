import json
import logging

import httpx

from app.integrations.notifier_client import NotifierClient
from app.schemas.events import ApplicationCreatedData, ApplicationCreatedEvent, Recipient


def make_event() -> ApplicationCreatedEvent:
    return ApplicationCreatedEvent(
        recipient=Recipient(email="ana@example.com"),
        data=ApplicationCreatedData(application_id=1, company="Acme", position="Dev"),
    )


def make_client(handler) -> NotifierClient:
    # MockTransport: httpx calls `handler` instead of opening a real connection.
    return NotifierClient(
        base_url="http://notifier:3000",
        internal_token="internal-token-1234",
        timeout_seconds=1,
        transport=httpx.MockTransport(handler),
    )


async def test_send_posts_event_to_notify_endpoint_with_internal_token():
    captured: list[httpx.Request] = []

    def handler(request: httpx.Request) -> httpx.Response:
        captured.append(request)
        return httpx.Response(202)

    event = make_event()
    await make_client(handler).send(event)

    request = captured[0]
    assert request.url == "http://notifier:3000/notify"
    assert request.headers["X-Internal-Token"] == "internal-token-1234"
    assert json.loads(request.content)["event_id"] == str(event.event_id)


async def test_send_reports_a_delivered_event():
    delivered = await make_client(lambda _: httpx.Response(202)).send(make_event())

    assert delivered is True


async def test_send_swallows_and_logs_server_errors(caplog):
    caplog.set_level(logging.WARNING)

    delivered = await make_client(lambda _: httpx.Response(500)).send(make_event())

    assert delivered is False
    assert "Could not deliver event" in caplog.text


async def test_send_swallows_connection_errors(caplog):
    caplog.set_level(logging.WARNING)

    def handler(request: httpx.Request) -> httpx.Response:
        raise httpx.ConnectError("connection refused", request=request)

    delivered = await make_client(handler).send(make_event())

    assert delivered is False
    assert "Could not deliver event" in caplog.text
