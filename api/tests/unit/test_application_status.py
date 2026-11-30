import pytest

from app.models.job_application import ApplicationStatus as S
from app.services.application_status import ALLOWED_TRANSITIONS, ensure_valid_transition
from app.services.exceptions import InvalidStatusTransitionError

# The cases are written by hand on purpose, NOT derived from ALLOWED_TRANSITIONS:
# a test that reads the table to check the table would pass even if the table were wrong.
VALID = [
    (S.APPLIED, S.INTERVIEWING),
    (S.APPLIED, S.REJECTED),
    (S.APPLIED, S.WITHDRAWN),
    (S.INTERVIEWING, S.OFFER),
    (S.INTERVIEWING, S.REJECTED),
    (S.INTERVIEWING, S.WITHDRAWN),
    (S.OFFER, S.ACCEPTED),
    (S.OFFER, S.REJECTED),
    (S.OFFER, S.WITHDRAWN),
]

INVALID = [
    (S.APPLIED, S.OFFER),  # decided: no offer without going through interviewing
    (S.APPLIED, S.ACCEPTED),
    (S.INTERVIEWING, S.APPLIED),
    (S.OFFER, S.INTERVIEWING),
    (S.OFFER, S.APPLIED),
]

FINAL = [S.ACCEPTED, S.REJECTED, S.WITHDRAWN]

# Every (final, other) pair: 3 finals x 5 other statuses. Staying put isn't a transition.
FROM_FINAL = [(final, new) for final in FINAL for new in S if new != final]


@pytest.mark.parametrize(("current", "new"), VALID)
def test_allows_valid_transitions(current, new):
    ensure_valid_transition(current, new)  # passes if it doesn't raise


@pytest.mark.parametrize(("current", "new"), INVALID)
def test_rejects_invalid_transitions(current, new):
    with pytest.raises(InvalidStatusTransitionError):
        ensure_valid_transition(current, new)


@pytest.mark.parametrize(("final", "new"), FROM_FINAL)
def test_final_statuses_cannot_change(final, new):
    with pytest.raises(InvalidStatusTransitionError):
        ensure_valid_transition(final, new)


def test_error_message_names_both_statuses():
    with pytest.raises(InvalidStatusTransitionError, match="from rejected to applied"):
        ensure_valid_transition(S.REJECTED, S.APPLIED)


def test_every_status_has_an_entry():
    # Guard: adding a Status to the enum without deciding its transitions fails here,
    # instead of as a KeyError (500) in production.
    assert set(ALLOWED_TRANSITIONS) == set(S)
