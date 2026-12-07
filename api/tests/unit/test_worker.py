import asyncio
import logging
import time

from app.worker import Loop, run_forever, run_loops

# Long enough that a test only ends quickly if the wait is really interrupted.
LONG_INTERVAL = 60
TIMEOUT_SECONDS = 2


async def test_runs_rounds_until_it_is_told_to_stop():
    stop = asyncio.Event()
    rounds = 0

    async def run_round():
        nonlocal rounds
        rounds += 1
        if rounds == 3:
            stop.set()

    await run_forever(run_round, name="Reminder", interval=0, stop=stop)

    assert rounds == 3


async def test_does_not_start_a_round_once_stopped():
    stop = asyncio.Event()
    stop.set()
    rounds = 0

    async def run_round():
        nonlocal rounds
        rounds += 1

    await run_forever(run_round, name="Reminder", interval=0, stop=stop)

    assert rounds == 0


async def test_waits_the_interval_between_rounds():
    stop = asyncio.Event()
    started: list[float] = []

    async def run_round():
        started.append(time.monotonic())
        if len(started) == 2:
            stop.set()

    await run_forever(run_round, name="Reminder", interval=0.05, stop=stop)

    assert started[1] - started[0] >= 0.05


async def test_a_stop_during_the_wait_ends_it_right_away():
    # `docker compose stop` must not hang until the next round (15 minutes).
    stop = asyncio.Event()

    async def run_round():
        # Stops a moment later, while the loop is already waiting.
        asyncio.get_running_loop().call_soon(stop.set)

    async with asyncio.timeout(TIMEOUT_SECONDS):
        await run_forever(run_round, name="Reminder", interval=LONG_INTERVAL, stop=stop)


async def test_a_stop_during_a_round_lets_that_round_finish():
    # Cutting a round short could leave a reminder sent but not marked.
    stop = asyncio.Event()
    finished: list[bool] = []

    async def run_round():
        stop.set()
        await asyncio.sleep(0)  # still running after the stop: it's not cancelled
        finished.append(True)

    async with asyncio.timeout(TIMEOUT_SECONDS):
        await run_forever(run_round, name="Reminder", interval=LONG_INTERVAL, stop=stop)

    assert finished == [True]


async def test_a_failed_round_is_logged_and_the_next_one_still_runs(caplog):
    caplog.set_level(logging.ERROR)
    stop = asyncio.Event()
    rounds = 0

    async def run_round():
        nonlocal rounds
        rounds += 1
        if rounds == 1:
            raise ConnectionError("database is down")
        stop.set()

    await run_forever(run_round, name="Reminder", interval=0, stop=stop)

    assert rounds == 2
    assert "Reminder round failed" in caplog.text


# --- several loops in one process ---


async def test_every_loop_runs_at_its_own_interval():
    stop = asyncio.Event()
    fast_rounds = 0

    async def fast():
        nonlocal fast_rounds
        fast_rounds += 1
        if fast_rounds == 3:
            stop.set()

    async def slow():
        pass

    async with asyncio.timeout(TIMEOUT_SECONDS):
        await run_loops(
            [Loop("Fast", fast, interval=0), Loop("Slow", slow, interval=LONG_INTERVAL)], stop
        )

    # The slow loop was still waiting its 60 s when the fast one did three rounds.
    assert fast_rounds == 3


async def test_a_loop_that_always_fails_does_not_stop_the_others(caplog):
    caplog.set_level(logging.ERROR)
    stop = asyncio.Event()
    healthy_rounds = 0

    async def broken():
        raise ConnectionError("notifier is down")

    async def healthy():
        nonlocal healthy_rounds
        healthy_rounds += 1
        if healthy_rounds == 3:
            stop.set()

    async with asyncio.timeout(TIMEOUT_SECONDS):
        await run_loops([Loop("Outbox", broken, interval=0), Loop("Reminder", healthy, 0)], stop)

    assert healthy_rounds == 3
    assert "Outbox round failed" in caplog.text


async def test_one_stop_ends_every_loop():
    # Both are in a long wait: a single stop.set() has to wake both, or this times out.
    stop = asyncio.Event()

    async def nothing():
        pass

    loops = [Loop("A", nothing, LONG_INTERVAL), Loop("B", nothing, LONG_INTERVAL)]
    async with asyncio.timeout(TIMEOUT_SECONDS):
        running = asyncio.create_task(run_loops(loops, stop))
        await asyncio.sleep(0.05)
        stop.set()
        await running
