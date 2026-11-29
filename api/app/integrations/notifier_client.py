import logging

import httpx

from app.schemas.events import Event

logger = logging.getLogger(__name__)


class NotifierClient:
    """HTTP client for the notifier service (see ADR 0001)."""

    def __init__(
        self,
        base_url: str,
        internal_token: str,
        timeout_seconds: float,
        transport: httpx.AsyncBaseTransport | None = None,
    ) -> None:
        self._base_url = base_url
        self._internal_token = internal_token
        self._timeout = timeout_seconds
        # Injectable for tests (httpx.MockTransport): no real server needed.
        self._transport = transport

    async def send(self, event: Event) -> None:
        """Sends the Event. Never raises: if the notifier fails, it logs and moves on."""
        try:
            async with httpx.AsyncClient(
                base_url=self._base_url, timeout=self._timeout, transport=self._transport
            ) as client:
                response = await client.post(
                    "/notify",
                    content=event.model_dump_json(),
                    headers={
                        "Content-Type": "application/json",
                        "X-Internal-Token": self._internal_token,
                    },
                )
                response.raise_for_status()
        except httpx.HTTPError:
            logger.warning(
                "Could not deliver event %s (%s) to notifier",
                event.event_id,
                event.type,
                exc_info=True,
            )
            return
        logger.info("Event %s (%s) delivered to notifier", event.event_id, event.type)
