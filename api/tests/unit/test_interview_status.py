from datetime import UTC, datetime, timedelta, timezone

import pytest

from app.core.errors import domain_error_handler
from app.models.interview import InterviewStatus as I
from app.models.job_application import ApplicationStatus as A
from app.services.exceptions import (
    ApplicationClosedError,
    InterviewNotScheduledError,
    InvalidStatusTransitionError,
)
from app.services.interview_status import (
    ALLOWED_TRANSITIONS,
    InterviewState,
    allowed_interview_statuses,
    can_reschedule,
    ensure_can_update_interview,
)

DATE = datetime(2026, 12, 10, 18, 0, tzinfo=UTC)
OTHER_DATE = DATE + timedelta(days=1)
SAME_INSTANT = DATE.astimezone(timezone(timedelta(hours=-3)))  # 15:00-03:00 == 18:00Z

OPEN = [A.APPLIED, A.INTERVIEWING, A.OFFER]
CLOSED = [A.ACCEPTED, A.REJECTED, A.WITHDRAWN]


def update(application, current, new, *, new_date=DATE):
    ensure_can_update_interview(
        application_status=application,
        current=InterviewState(current, DATE),
        new=InterviewState(new, new_date),
    )


# --- Status only, open application. Written by hand, not derived from the table. ---


@pytest.mark.parametrize("application", OPEN)
@pytest.mark.parametrize(
    ("current", "new"),
    [
        (I.SCHEDULED, I.COMPLETED),
        (I.SCHEDULED, I.CANCELLED),
        (I.COMPLETED, I.SCHEDULED),
        (I.CANCELLED, I.SCHEDULED),
    ],
)
def test_allows_valid_transitions(application, current, new):
    update(application, current, new)  # passes if it doesn't raise


@pytest.mark.parametrize("application", [A.INTERVIEWING, A.REJECTED])
@pytest.mark.parametrize(
    ("current", "new"), [(I.COMPLETED, I.CANCELLED), (I.CANCELLED, I.COMPLETED)]
)
def test_completed_and_cancelled_do_not_turn_into_each_other(application, current, new):
    with pytest.raises(InvalidStatusTransitionError, match=f"from {current} to {new}"):
        update(application, current, new)


# --- Rescheduling ---


@pytest.mark.parametrize("application", OPEN)
def test_a_scheduled_interview_can_be_rescheduled(application):
    update(application, I.SCHEDULED, I.SCHEDULED, new_date=OTHER_DATE)


@pytest.mark.parametrize("status", [I.COMPLETED, I.CANCELLED])
def test_an_interview_that_is_not_scheduled_cannot_be_rescheduled(status):
    with pytest.raises(InterviewNotScheduledError, match=f"is {status}"):
        update(A.INTERVIEWING, status, status, new_date=OTHER_DATE)


# --- Date and status together: the date is checked against the RESULTING status. ---


@pytest.mark.parametrize("current", [I.COMPLETED, I.CANCELLED])
def test_can_reactivate_and_reschedule_at_once(current):
    update(A.INTERVIEWING, current, I.SCHEDULED, new_date=OTHER_DATE)


@pytest.mark.parametrize("new", [I.COMPLETED, I.CANCELLED])
def test_cannot_reschedule_while_leaving_scheduled(new):
    with pytest.raises(InterviewNotScheduledError):
        update(A.INTERVIEWING, I.SCHEDULED, new, new_date=OTHER_DATE)


# Dates are compared as instants, not by what the clock shows.


def test_completing_with_the_same_instant_in_another_time_zone_is_not_rescheduling():
    update(A.INTERVIEWING, I.SCHEDULED, I.COMPLETED, new_date=SAME_INSTANT)


def test_the_same_clock_time_in_another_time_zone_is_rescheduling():
    same_clock = DATE.replace(tzinfo=timezone(timedelta(hours=-3)))

    with pytest.raises(InterviewNotScheduledError):
        update(A.INTERVIEWING, I.SCHEDULED, I.COMPLETED, new_date=same_clock)


# --- Closed application ---


@pytest.mark.parametrize("application", CLOSED)
@pytest.mark.parametrize("new", [I.COMPLETED, I.CANCELLED])
def test_a_closed_application_still_lets_interviews_end(application, new):
    update(application, I.SCHEDULED, new)


@pytest.mark.parametrize("application", CLOSED)
@pytest.mark.parametrize("current", [I.COMPLETED, I.CANCELLED])
@pytest.mark.parametrize("date", [DATE, OTHER_DATE])
def test_a_closed_application_does_not_reactivate_interviews(application, current, date):
    with pytest.raises(ApplicationClosedError, match=f"is {application}"):
        update(application, current, I.SCHEDULED, new_date=date)


@pytest.mark.parametrize("application", CLOSED)
def test_a_closed_application_does_not_reschedule_interviews(application):
    with pytest.raises(ApplicationClosedError):
        update(application, I.SCHEDULED, I.SCHEDULED, new_date=OTHER_DATE)


# --- Sending what is already stored isn't a change, so there is nothing to reject. ---


@pytest.mark.parametrize("application", [A.INTERVIEWING, A.REJECTED])
@pytest.mark.parametrize("status", list(I))
@pytest.mark.parametrize("date", [DATE, SAME_INSTANT], ids=["same", "other time zone"])
def test_sending_the_same_values_is_always_allowed(application, status, date):
    update(application, status, status, new_date=date)


# --- Guards ---


async def test_not_scheduled_is_a_conflict():
    response = await domain_error_handler(None, InterviewNotScheduledError(I.COMPLETED))

    assert response.status_code == 409


def test_every_status_has_an_entry():
    assert set(ALLOWED_TRANSITIONS) == set(I)


# --- What clients are told they can do. Written by hand, not derived from the rules. ---


@pytest.mark.parametrize(
    ("application", "current", "expected"),
    [
        (A.INTERVIEWING, I.SCHEDULED, [I.COMPLETED, I.CANCELLED]),
        (A.INTERVIEWING, I.COMPLETED, [I.SCHEDULED]),
        (A.INTERVIEWING, I.CANCELLED, [I.SCHEDULED]),
        # Closed: it can still be completed or cancelled, never scheduled again.
        (A.REJECTED, I.SCHEDULED, [I.COMPLETED, I.CANCELLED]),
        (A.REJECTED, I.COMPLETED, []),
        (A.REJECTED, I.CANCELLED, []),
    ],
)
def test_allowed_statuses_in_lifecycle_order(application, current, expected):
    assert allowed_interview_statuses(application, current) == expected


@pytest.mark.parametrize(
    ("application", "current", "expected"),
    [
        (A.INTERVIEWING, I.SCHEDULED, True),
        (A.INTERVIEWING, I.COMPLETED, False),
        (A.INTERVIEWING, I.CANCELLED, False),
        (A.REJECTED, I.SCHEDULED, False),
    ],
)
def test_only_a_scheduled_interview_of_an_open_application_can_be_rescheduled(
    application, current, expected
):
    assert can_reschedule(application, current) is expected
