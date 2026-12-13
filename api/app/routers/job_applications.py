from typing import Annotated

from fastapi import APIRouter, Query, status

from app.core.deps import CurrentUser, JobApplicationServiceDep
from app.routers.params import PathId
from app.routers.responses import PROTECTED, error_responses
from app.schemas.job_application import (
    JobApplicationCreate,
    JobApplicationFilters,
    JobApplicationRead,
    JobApplicationUpdate,
    StatusOptionRead,
)
from app.services.exceptions import InvalidStatusTransitionError, JobApplicationNotFoundError
from app.services.job_application_service import JobApplicationDetails

# Every endpoint needs a token and validates its input: documented once, for all of them.
router = APIRouter(prefix="/applications", tags=["applications"], responses=PROTECTED)

_NOT_FOUND = error_responses(JobApplicationNotFoundError)


def _to_read(details: JobApplicationDetails) -> JobApplicationRead:
    options = [StatusOptionRead.model_validate(option) for option in details.allowed_statuses]
    return JobApplicationRead.build(details.application, details.next_interview, options)


@router.post("", response_model=JobApplicationRead, status_code=status.HTTP_201_CREATED)
async def create_application(
    data: JobApplicationCreate, user: CurrentUser, service: JobApplicationServiceDep
) -> JobApplicationRead:
    """Start tracking a Job Application. It starts as `applied` unless another Status is
    given."""
    return _to_read(await service.create(user, data))


@router.get("", response_model=list[JobApplicationRead])
async def list_applications(
    filters: Annotated[JobApplicationFilters, Query()],
    user: CurrentUser,
    service: JobApplicationServiceDep,
) -> list[JobApplicationRead]:
    """The current User's Job Applications, optionally filtered by Status. Paginated with
    `limit` and `offset`."""
    return [_to_read(item) for item in await service.list_applications(user, filters)]


@router.get("/{application_id}", response_model=JobApplicationRead, responses=_NOT_FOUND)
async def get_application(
    application_id: PathId, user: CurrentUser, service: JobApplicationServiceDep
) -> JobApplicationRead:
    """One Job Application, with its next scheduled Interview.

    Another User's Job Application answers 404, not 403: for you it doesn't exist.
    """
    return _to_read(await service.get(user, application_id))


@router.patch(
    "/{application_id}",
    response_model=JobApplicationRead,
    responses=error_responses(JobApplicationNotFoundError, InvalidStatusTransitionError),
)
async def update_application(
    application_id: PathId,
    data: JobApplicationUpdate,
    user: CurrentUser,
    service: JobApplicationServiceDep,
) -> JobApplicationRead:
    """Change some fields: only the ones sent are applied.

    A Status change must follow the allowed transitions (a closed Job Application never
    reopens), and notifies the notifier service.
    """
    return _to_read(await service.update(user, application_id, data))


@router.delete("/{application_id}", status_code=status.HTTP_204_NO_CONTENT, responses=_NOT_FOUND)
async def delete_application(
    application_id: PathId, user: CurrentUser, service: JobApplicationServiceDep
) -> None:
    """Delete a Job Application and its Interviews."""
    await service.delete(user, application_id)
