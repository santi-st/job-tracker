import pytest
from pydantic import ValidationError

from app.schemas.job_application import JobApplicationCreate, JobApplicationUpdate


@pytest.mark.parametrize("field", ["company", "position", "status"])
def test_update_rejects_explicit_null_for_required_field(field):
    with pytest.raises(ValidationError, match=field):
        JobApplicationUpdate.model_validate({field: None})


def test_update_leaves_out_the_fields_not_sent():
    update = JobApplicationUpdate.model_validate({"company": "Globex"})

    assert update.model_dump(exclude_unset=True) == {"company": "Globex"}


@pytest.mark.parametrize("field", ["company", "position", "status"])
def test_update_docs_show_fields_as_optional_but_not_null(field):
    schema = JobApplicationUpdate.model_json_schema()

    assert field not in schema.get("required", [])
    # A null default would tell clients that they can send null, which is a 422.
    assert "default" not in schema["properties"][field]
    assert "null" not in str(schema["properties"][field])


def test_update_docs_show_job_url_as_nullable():
    # The one field that can go back to null.
    schema = JobApplicationUpdate.model_json_schema()

    assert "null" in str(schema["properties"]["job_url"])


def test_update_allows_clearing_job_url():
    update = JobApplicationUpdate.model_validate({"job_url": None})

    assert update.model_dump(exclude_unset=True) == {"job_url": None}


def test_create_rejects_non_http_job_url():
    with pytest.raises(ValidationError):
        JobApplicationCreate(company="Acme", position="Dev", job_url="ftp://acme.com/job")


def test_create_keeps_job_url_as_sent():
    created = JobApplicationCreate(company="Acme", position="Dev", job_url="https://acme.com")

    assert created.job_url == "https://acme.com"


def test_create_rejects_blank_company():
    with pytest.raises(ValidationError):
        JobApplicationCreate(company="   ", position="Dev")
