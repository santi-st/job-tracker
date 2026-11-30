from unittest.mock import AsyncMock, Mock

import pytest

from app.models.job_application import ApplicationStatus, JobApplication
from app.models.user import User
from app.repositories.job_application_repository import JobApplicationRepository
from app.schemas.events import ApplicationCreatedEvent, ApplicationStatusChangedEvent
from app.schemas.job_application import (
    JobApplicationCreate,
    JobApplicationFilters,
    JobApplicationUpdate,
)
from app.services.exceptions import InvalidStatusTransitionError, JobApplicationNotFoundError
from app.services.job_application_service import JobApplicationService

OWNER = User(id=1, email="ana@example.com", hashed_password="x")


def make_application(**overrides) -> JobApplication:
    fields = {
        "id": 10,
        "owner_id": OWNER.id,
        "company": "Acme",
        "position": "Backend Engineer",
        "status": ApplicationStatus.APPLIED,
        "job_url": None,
    }
    return JobApplication(**(fields | overrides))


@pytest.fixture
def applications() -> AsyncMock:
    repo = AsyncMock(spec=JobApplicationRepository)
    repo.create.return_value = make_application()
    repo.get_for_owner.return_value = make_application()
    repo.update.return_value = make_application()
    return repo


@pytest.fixture
def publisher() -> Mock:
    return Mock()


@pytest.fixture
def service(applications, publisher) -> JobApplicationService:
    return JobApplicationService(applications, publisher)


async def test_create_persists_the_application_for_its_owner(service, applications):
    await service.create(OWNER, JobApplicationCreate(company="Acme", position="Backend Engineer"))

    assert applications.create.await_args.kwargs["owner_id"] == OWNER.id


async def test_create_defaults_status_to_applied(service, applications):
    await service.create(OWNER, JobApplicationCreate(company="Acme", position="Backend Engineer"))

    assert applications.create.await_args.kwargs["status"] == ApplicationStatus.APPLIED


async def test_create_publishes_application_created_event_to_the_owner(service, publisher):
    await service.create(OWNER, JobApplicationCreate(company="Acme", position="Backend Engineer"))

    event = publisher.publish.call_args.args[0]
    assert isinstance(event, ApplicationCreatedEvent)
    assert event.recipient.email == OWNER.email
    assert event.data.application_id == 10


async def test_get_raises_not_found_when_application_is_not_the_owners(service, applications):
    applications.get_for_owner.return_value = None

    with pytest.raises(JobApplicationNotFoundError):
        await service.get(OWNER, 99)


async def test_list_passes_filters_to_the_repository(service, applications):
    filters = JobApplicationFilters(status=ApplicationStatus.OFFER, limit=5, offset=10)

    await service.list_applications(OWNER, filters)

    applications.list_for_owner.assert_awaited_once_with(
        OWNER.id, status=ApplicationStatus.OFFER, limit=5, offset=10
    )


async def test_update_applies_only_the_fields_sent(service, applications):
    await service.update(OWNER, 10, JobApplicationUpdate(status=ApplicationStatus.INTERVIEWING))

    changes = applications.update.await_args.args[1]
    assert changes == {"status": ApplicationStatus.INTERVIEWING}


async def test_update_raises_not_found_for_foreign_application(service, applications):
    applications.get_for_owner.return_value = None

    with pytest.raises(JobApplicationNotFoundError):
        await service.update(OWNER, 99, JobApplicationUpdate(company="Other"))

    applications.update.assert_not_awaited()


async def test_update_does_not_save_an_invalid_status_transition(service, applications):
    with pytest.raises(InvalidStatusTransitionError):
        await service.update(OWNER, 10, JobApplicationUpdate(status=ApplicationStatus.OFFER))

    applications.update.assert_not_awaited()


async def test_update_accepts_the_current_status_even_if_final(service, applications):
    # A client may resend the whole object; repeating the Status isn't a transition.
    applications.get_for_owner.return_value = make_application(status=ApplicationStatus.REJECTED)

    await service.update(OWNER, 10, JobApplicationUpdate(status=ApplicationStatus.REJECTED))

    applications.update.assert_awaited_once()


async def test_update_allows_editing_other_fields_of_a_closed_application(service, applications):
    applications.get_for_owner.return_value = make_application(status=ApplicationStatus.REJECTED)

    await service.update(OWNER, 10, JobApplicationUpdate(company="Acme Corp"))

    applications.update.assert_awaited_once()


async def test_update_publishes_status_changed_event_to_the_owner(service, applications, publisher):
    applications.update.return_value = make_application(status=ApplicationStatus.INTERVIEWING)

    await service.update(OWNER, 10, JobApplicationUpdate(status=ApplicationStatus.INTERVIEWING))

    event = publisher.publish.call_args.args[0]
    assert isinstance(event, ApplicationStatusChangedEvent)
    assert event.recipient.email == OWNER.email
    assert event.data.application_id == 10


@pytest.mark.parametrize(
    "data",
    [
        JobApplicationUpdate(company="Acme Corp"),
        JobApplicationUpdate(status=ApplicationStatus.APPLIED),
    ],
    ids=["status not sent", "same status"],
)
async def test_update_publishes_nothing_when_the_status_stays_the_same(service, publisher, data):
    await service.update(OWNER, 10, data)

    publisher.publish.assert_not_called()


async def test_update_publishes_nothing_for_an_invalid_transition(service, publisher):
    with pytest.raises(InvalidStatusTransitionError):
        await service.update(OWNER, 10, JobApplicationUpdate(status=ApplicationStatus.OFFER))

    publisher.publish.assert_not_called()


async def test_update_publishes_nothing_when_saving_fails(service, applications, publisher):
    applications.update.side_effect = RuntimeError("database down")

    with pytest.raises(RuntimeError):
        await service.update(OWNER, 10, JobApplicationUpdate(status=ApplicationStatus.INTERVIEWING))

    publisher.publish.assert_not_called()


async def test_delete_removes_the_owned_application(service, applications):
    await service.delete(OWNER, 10)

    applications.delete.assert_awaited_once_with(applications.get_for_owner.return_value)


async def test_delete_raises_not_found_for_foreign_application(service, applications):
    applications.get_for_owner.return_value = None

    with pytest.raises(JobApplicationNotFoundError):
        await service.delete(OWNER, 99)

    applications.delete.assert_not_awaited()
