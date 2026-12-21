"""Valid changes to an Interview (see CONTEXT.md). Pure rules: no database, no HTTP."""

from datetime import UTC, datetime, timedelta
from typing import NamedTuple

from app.models.interview import InterviewStatus
from app.models.job_application import ApplicationStatus
from app.services.application_status import ensure_can_schedule_interview
from app.services.exceptions import (
    DomainError,
    InterviewNotScheduledError,
    InvalidStatusTransitionError,
)

ALLOWED_TRANSITIONS: dict[InterviewStatus, frozenset[InterviewStatus]] = {
    InterviewStatus.SCHEDULED: frozenset({InterviewStatus.COMPLETED, InterviewStatus.CANCELLED}),
    # Both can go back to scheduled, to undo a mistake or reactivate the Interview.
    InterviewStatus.COMPLETED: frozenset({InterviewStatus.SCHEDULED}),
    InterviewStatus.CANCELLED: frozenset({InterviewStatus.SCHEDULED}),
}


class InterviewState(NamedTuple):
    """The part of an Interview that the rules look at."""

    status: InterviewStatus
    scheduled_at: datetime


def ensure_can_update_interview(
    *, application_status: ApplicationStatus, current: InterviewState, new: InterviewState
) -> None:
    """Raises a DomainError if an Interview can't go from `current` to `new`.

    `new` is the complete resulting state, so a PATCH with date and status is judged as
    a single change: the date is checked against the status the Interview ends up with.
    """
    if new == current:
        return
    _ensure_valid_transition(current.status, new.status)
    _ensure_can_reschedule(current, new)
    # Any change that ends in scheduled (reactivating or rescheduling) is scheduling.
    if new.status is InterviewStatus.SCHEDULED:
        ensure_can_schedule_interview(application_status)


def _ensure_valid_transition(current: InterviewStatus, new: InterviewStatus) -> None:
    if new is not current and new not in ALLOWED_TRANSITIONS[current]:
        raise InvalidStatusTransitionError(current, new)


def _ensure_can_reschedule(current: InterviewState, new: InterviewState) -> None:
    rescheduled = new.scheduled_at != current.scheduled_at
    if rescheduled and new.status is not InterviewStatus.SCHEDULED:
        raise InterviewNotScheduledError(new.status)


# What clients are told they can do, asked of ensure_can_update_interview itself: the rules
# stay written once. Only whether the date changes matters to them, not which date it is.
_ANY_DATE = datetime(2000, 1, 1, tzinfo=UTC)


def _accepts(application_status: ApplicationStatus, current: InterviewState, new: InterviewState):
    try:
        ensure_can_update_interview(application_status=application_status, current=current, new=new)
    except DomainError:
        return False
    return True


def allowed_interview_statuses(
    application_status: ApplicationStatus, current: InterviewStatus
) -> list[InterviewStatus]:
    """The Statuses an Interview can change to now, in lifecycle order (the enum's)."""
    state = InterviewState(current, _ANY_DATE)
    return [
        status
        for status in InterviewStatus
        if status is not current
        and _accepts(application_status, state, state._replace(status=status))
    ]


def can_reschedule(application_status: ApplicationStatus, current: InterviewStatus) -> bool:
    """Whether its date can change now, keeping its Status."""
    state = InterviewState(current, _ANY_DATE)
    later = state._replace(scheduled_at=_ANY_DATE + timedelta(days=1))
    return _accepts(application_status, state, later)
