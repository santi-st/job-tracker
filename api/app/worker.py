"""The worker: `python -m app.worker`.

A separate process built from the same code as the API, with two loops at their own pace:
- the outbox relay, every few seconds: delivers the Events the API saved (ADR 0005);
- the reminders, every few minutes: finds the Interviews that are due (ADR 0004).

Both run in ONE event loop (asyncio.gather): while one waits for Postgres or the
notifier, the other runs. No threads, the same idea as Node.
"""

import asyncio
import logging
import signal
from collections.abc import Awaitable, Callable, Sequence
from dataclasses import dataclass
from datetime import timedelta
from functools import partial

from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app.core.config import get_settings
from app.core.database import get_engine, get_sessionmaker
from app.core.deps import get_notifier_client
from app.core.logging_config import configure_logging
from app.integrations.clock import SystemClock
from app.repositories.interview_repository import InterviewRepository
from app.repositories.outbox_repository import OutboxRepository
from app.services.outbox_relay_service import OutboxRelayService, RelayRound
from app.services.ports import EventSender
from app.services.reminder_service import ReminderService

logger = logging.getLogger(__name__)


Round = Callable[[], Awaitable[object]]


@dataclass(frozen=True)
class Loop:
    name: str
    run_round: Round
    interval: float


async def run_loops(loops: Sequence[Loop], stop: asyncio.Event) -> None:
    """Runs every loop concurrently until `stop` is set, and returns once all have ended.

    gather would propagate the first exception and abandon the others, but run_forever
    never raises: a failing loop logs and keeps going, without taking the rest down.
    """
    await asyncio.gather(
        *(
            run_forever(loop.run_round, name=loop.name, interval=loop.interval, stop=stop)
            for loop in loops
        )
    )


async def run_forever(run_round: Round, *, name: str, interval: float, stop: asyncio.Event) -> None:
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
            logger.exception("%s round failed", name)
        await _wait_unless_stopped(stop, interval)


async def _wait_unless_stopped(stop: asyncio.Event, seconds: float) -> None:
    # Not asyncio.sleep: a sleep can't be woken up, and `docker compose stop` would hang
    # until it ends (and then get killed). Waiting on the Event with a timeout ends at
    # whichever comes first: the interval, or the stop.
    try:
        await asyncio.wait_for(stop.wait(), timeout=seconds)
    except TimeoutError:
        pass  # The interval passed without a stop: time for the next round.


async def run_reminder_round(
    sessions: async_sessionmaker[AsyncSession], *, window: timedelta
) -> int:
    """One round with the real collaborators. The database comes in as a parameter, so
    the end-to-end test points it at the test one. Returns how many were queued."""
    # A new session per round: nothing loaded in one round is reused, stale, in the next.
    async with sessions() as session:
        service = ReminderService(
            InterviewRepository(session),
            session,
            OutboxRepository(session),
            SystemClock(),
            window=window,
        )
        queued = await service.queue_due_reminders()
    logger.info("Reminder round: %d queued", queued)
    return queued


async def run_relay_round(
    sessions: async_sessionmaker[AsyncSession],
    sender: EventSender,
    *,
    batch_size: int,
    max_attempts: int,
) -> RelayRound:
    async with sessions() as session:
        service = OutboxRelayService(
            OutboxRepository(session),
            session,
            sender,
            SystemClock(),
            batch_size=batch_size,
            max_attempts=max_attempts,
        )
        result = await service.relay_pending()
    # Logged only when there was something to do: an idle relay runs every few seconds.
    if result.sent or result.failed:
        logger.info("Outbox round: %d sent, %d failed", result.sent, result.failed)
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

    sessions = get_sessionmaker()
    sender = get_notifier_client(settings)
    loops = [
        Loop(
            "Outbox",
            partial(
                run_relay_round,
                sessions,
                sender,
                batch_size=settings.outbox_batch_size,
                max_attempts=settings.outbox_max_attempts,
            ),
            interval=settings.outbox_interval_seconds,
        ),
        Loop(
            "Reminder",
            partial(
                run_reminder_round,
                sessions,
                window=timedelta(hours=settings.reminder_window_hours),
            ),
            interval=settings.reminder_interval_minutes * 60,
        ),
    ]
    logger.info(
        "Worker started: outbox every %s s, reminders every %s min (window %s h)",
        settings.outbox_interval_seconds,
        settings.reminder_interval_minutes,
        settings.reminder_window_hours,
    )
    await run_loops(loops, stop)
    # Closes the pooled connections, so Postgres doesn't log them as dropped.
    await get_engine().dispose()
    logger.info("Worker stopped")


if __name__ == "__main__":
    asyncio.run(main())
