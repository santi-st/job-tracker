import logging

import httpx

from app.schemas.events import Event

logger = logging.getLogger(__name__)


class NotifierClient:
    """Cliente HTTP del servicio notifier (ver ADR 0001)."""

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
        # Inyectable para tests (httpx.MockTransport): no hace falta un servidor real.
        self._transport = transport

    async def send(self, event: Event) -> None:
        """Manda el Evento. Nunca levanta: si el notifier falla, se loguea y se sigue."""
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
