import pytest
from pydantic import ValidationError

from app.schemas.job_application import JobApplicationCreate, JobApplicationUpdate


def test_update_rejects_explicit_null_for_required_field():
    with pytest.raises(ValidationError):
        JobApplicationUpdate.model_validate({"company": None})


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
