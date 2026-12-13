"""Valid Status transitions of a Job Application (see CONTEXT.md)."""

from dataclasses import dataclass

from app.models.job_application import ApplicationStatus
from app.services.exceptions import ApplicationClosedError, InvalidStatusTransitionError

_FINAL: frozenset[ApplicationStatus] = frozenset()

ALLOWED_TRANSITIONS: dict[ApplicationStatus, frozenset[ApplicationStatus]] = {
    ApplicationStatus.APPLIED: frozenset(
        {ApplicationStatus.INTERVIEWING, ApplicationStatus.REJECTED, ApplicationStatus.WITHDRAWN}
    ),
    ApplicationStatus.INTERVIEWING: frozenset(
        {ApplicationStatus.OFFER, ApplicationStatus.REJECTED, ApplicationStatus.WITHDRAWN}
    ),
    ApplicationStatus.OFFER: frozenset(
        {ApplicationStatus.ACCEPTED, ApplicationStatus.REJECTED, ApplicationStatus.WITHDRAWN}
    ),
    # Final: a closed Job Application is never reopened; a new contact is a new one.
    ApplicationStatus.ACCEPTED: _FINAL,
    ApplicationStatus.REJECTED: _FINAL,
    ApplicationStatus.WITHDRAWN: _FINAL,
}


@dataclass(frozen=True)
class StatusOption:
    """A Status a Job Application can change to, and whether there's no way back from it."""

    status: ApplicationStatus
    is_final: bool


def ensure_valid_transition(current: ApplicationStatus, new: ApplicationStatus) -> None:
    """Raises InvalidStatusTransitionError if `current` can't go to `new`.

    Staying in the same Status isn't a transition: callers only call this when the
    Status actually changes (the service decides that, because it also decides
    whether to publish `application.status_changed`).
    """
    if new not in ALLOWED_TRANSITIONS[current]:
        raise InvalidStatusTransitionError(current, new)


def allowed_statuses(current: ApplicationStatus) -> list[StatusOption]:
    """Where `current` can go, in lifecycle order; empty once it's final.

    Clients show these options instead of keeping their own copy of the table. Ordered by
    the enum because the table holds sets, whose order changes from one process to another.
    """
    return [
        StatusOption(status, is_final(status))
        for status in ApplicationStatus
        if status in ALLOWED_TRANSITIONS[current]
    ]


def is_final(status: ApplicationStatus) -> bool:
    # Final = nowhere left to go. Derived from the table, so the list of final Statuses
    # isn't written twice.
    return not ALLOWED_TRANSITIONS[status]


def ensure_can_schedule_interview(status: ApplicationStatus) -> None:
    """Raises ApplicationClosedError if the Job Application is in a final Status."""
    if is_final(status):
        raise ApplicationClosedError(status)
