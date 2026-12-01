from datetime import UTC, datetime

import pytest
from pydantic import ValidationError

from app.models.interview import Interview, InterviewStatus
from app.schemas.interview import InterviewCreate, InterviewRead, InterviewUpdate

AWARE = "2026-12-01T15:00:00-03:00"
NAIVE = "2026-12-01T15:00:00"
# Valid dates that, converted to UTC, fall outside the years Python can represent.
BEFORE_YEAR_1 = "0001-01-01T00:00:00+14:00"
AFTER_YEAR_9999 = "9999-12-31T23:59:59-14:00"


def test_create_keeps_the_exact_instant():
    data = InterviewCreate.model_validate({"scheduled_at": AWARE})

    assert data.scheduled_at == datetime(2026, 12, 1, 18, 0, tzinfo=UTC)


@pytest.mark.parametrize(
    "body",
    [
        {},
        {"scheduled_at": None},
        {"scheduled_at": NAIVE},
        {"scheduled_at": BEFORE_YEAR_1},
        {"scheduled_at": AFTER_YEAR_9999},
    ],
    ids=["missing", "null", "without time zone", "before year 1", "after year 9999"],
)
def test_create_rejects_an_invalid_date(body):
    with pytest.raises(ValidationError, match="scheduled_at"):
        InterviewCreate.model_validate(body)


def test_create_only_takes_the_date():
    # The application comes from the URL and the status always starts as scheduled.
    assert set(InterviewCreate.model_fields) == {"scheduled_at"}


@pytest.mark.parametrize(
    ("body", "changes"),
    [
        ({}, {}),
        ({"status": "completed"}, {"status": InterviewStatus.COMPLETED}),
        ({"scheduled_at": AWARE}, {"scheduled_at": datetime(2026, 12, 1, 18, 0, tzinfo=UTC)}),
    ],
    ids=["nothing", "only status", "only date"],
)
def test_update_contains_only_the_fields_sent(body, changes):
    assert InterviewUpdate.model_validate(body).model_dump(exclude_unset=True) == changes


@pytest.mark.parametrize(
    ("field", "value"),
    [
        ("scheduled_at", None),
        ("scheduled_at", NAIVE),
        ("scheduled_at", BEFORE_YEAR_1),
        ("scheduled_at", AFTER_YEAR_9999),
        ("status", None),
        ("status", "postponed"),
    ],
)
def test_update_rejects_invalid_values(field, value):
    with pytest.raises(ValidationError, match=field):
        InterviewUpdate.model_validate({field: value})


@pytest.mark.parametrize("field", ["scheduled_at", "status"])
def test_update_docs_show_fields_as_optional_but_not_null(field):
    schema = InterviewUpdate.model_json_schema()

    assert field not in schema.get("required", [])
    # A null default would tell clients that they can send null, which is a 422.
    assert "default" not in schema["properties"][field]
    assert "null" not in str(schema["properties"][field])


def test_read_exposes_the_interview_without_its_application():
    now = datetime(2026, 12, 1, 18, 0, tzinfo=UTC)
    interview = Interview(
        id=1,
        application_id=2,
        scheduled_at=now,
        status=InterviewStatus.SCHEDULED,
        created_at=now,
        updated_at=now,
    )

    assert InterviewRead.model_validate(interview).model_dump() == {
        "id": 1,
        "application_id": 2,
        "scheduled_at": now,
        "status": InterviewStatus.SCHEDULED,
        "created_at": now,
        "updated_at": now,
    }
