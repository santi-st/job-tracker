"""The reminders worker: `python -m app.worker`.

A separate process built from the same code as the API. Every few minutes it runs one
round of ReminderService. No request triggers it, which is why it isn't a BackgroundTask
(ADR 0001: a scheduled trigger is one of the signals that a request isn't enough).
"""

import asyncio
import logging
import signal
from collections.abc import Awaitable, Callable
from datetime import timedelta
from functools import partial

from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app.core.config import get_settings
from app.core.database import get_engine, get_sessionmaker
from app.core.deps import get_notifier_client
from app.core.logging_config import configure_logging
from app.integrations.clock import SystemClock
from app.repositories.interview_repository import InterviewRepository
from app.services.ports import EventSender
from app.services.reminder_service import ReminderRound, ReminderService

logger = logging.getLogger(__name__)


async def run_forever(
    run_round: Callable[[], Awaitable[object]], *, interval: float, stop: asyncio.Event
) -> None:
    """Runs a round every `interval` seconds until `stop` is set.

    A stop never cuts a round short: it ends the wait, or it's noticed once the round
    finishes. Cutting one could leave a reminder sent but not marked.
    """
    while not stop.is_set():
        try:
            await run_round()
        except Exception:
            # Any failure (the database is down, a bug): log it and try again next round.
            # One bad round must not kill the worker.
            logger.exception("Reminder round failed")
        await _wait_unless_stopped(stop, interval)


async def _wait_unless_stopped(stop: asyncio.Event, seconds: float) -> None:
    # Not asyncio.sleep: a sleep can't be woken up, and `docker compose stop` would hang
    # until it ends (and then get killed). Waiting on the Event with a timeout ends at
    # whichever comes first: the interval, or the stop.
    try:
        await asyncio.wait_for(stop.wait(), timeout=seconds)
    except TimeoutError:
        pass  # The interval passed without a stop: time for the next round.


async def run_round(
    sessions: async_sessionmaker[AsyncSession], sender: EventSender, *, window: timedelta
) -> ReminderRound:
    """One round with the real collaborators. The database and the notifier come in as
    parameters, so the end-to-end test points them at the test ones."""
    # A new session per round: nothing loaded in one round is reused, stale, in the next.
    async with sessions() as session:
        service = ReminderService(
            InterviewRepository(session), session, sender, SystemClock(), window=window
        )
        result = await service.send_due_reminders()
    logger.info("Reminder round: %d sent, %d failed", result.sent, result.failed)
    return result


async def main() -> None:
    configure_logging()
    settings = get_settings()
    stop = asyncio.Event()
    # SIGTERM: `docker compose stop`. SIGINT: Ctrl+C, and watchfiles restarting the worker
    # after a code change. Both only set the Event; the loop decides when to stop.
    loop = asyncio.get_running_loop()
    for sig in (signal.SIGTERM, signal.SIGINT):
        loop.add_signal_handler(sig, stop.set)

    logger.info(
        "Reminders worker started: every %s min, window %s h",
        settings.reminder_interval_minutes,
        settings.reminder_window_hours,
    )
    await run_forever(
        partial(
            run_round,
            get_sessionmaker(),
            get_notifier_client(settings),
            window=timedelta(hours=settings.reminder_window_hours),
        ),
        interval=settings.reminder_interval_minutes * 60,
        stop=stop,
    )
    # Closes the pooled connections, so Postgres doesn't log them as dropped.
    await get_engine().dispose()
    logger.info("Reminders worker stopped")


if __name__ == "__main__":
    asyncio.run(main())
