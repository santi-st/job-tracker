from datetime import UTC, datetime

from app.integrations.clock import SystemClock


def test_system_clock_gives_the_current_time_with_time_zone():
    before = datetime.now(UTC)

    now = SystemClock().now()

    # Comparing with a naive datetime would raise a TypeError.
    assert before <= now <= datetime.now(UTC)
