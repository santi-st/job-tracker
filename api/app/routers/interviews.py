from fastapi import APIRouter, status

from app.core.deps import CurrentUser, InterviewServiceDep
from app.models.interview import Interview
from app.routers.params import PathId
from app.routers.responses import PROTECTED, error_responses
from app.schemas.interview import InterviewCreate, InterviewRead, InterviewUpdate
from app.services.exceptions import (
    ApplicationClosedError,
    InterviewNotFoundError,
    InterviewNotScheduledError,
    InvalidStatusTransitionError,
    JobApplicationNotFoundError,
)

# Nested: an Interview only exists within its Job Application. Every endpoint below
# receives the `application_id` of the prefix, so every one can answer its 404.
router = APIRouter(
    prefix="/applications/{application_id}/interviews",
    tags=["interviews"],
    responses={**PROTECTED, **error_responses(JobApplicationNotFoundError)},
)


@router.post(
    "",
    response_model=InterviewRead,
    status_code=status.HTTP_201_CREATED,
    responses=error_responses(JobApplicationNotFoundError, ApplicationClosedError),
)
async def create_interview(
    application_id: PathId, data: InterviewCreate, user: CurrentUser, service: InterviewServiceDep
) -> Interview:
    """Schedule an Interview. The first one moves an `applied` Job Application to
    `interviewing`. A reminder is sent shortly before `scheduled_at`."""
    return await service.create(user, application_id, data)


@router.get("", response_model=list[InterviewRead])
async def list_interviews(
    application_id: PathId, user: CurrentUser, service: InterviewServiceDep
) -> list[Interview]:
    """Every Interview of a Job Application, in any Status."""
    return await service.list_for_application(user, application_id)


@router.get(
    "/{interview_id}",
    response_model=InterviewRead,
    responses=error_responses(JobApplicationNotFoundError, InterviewNotFoundError),
)
async def get_interview(
    application_id: PathId, interview_id: PathId, user: CurrentUser, service: InterviewServiceDep
) -> Interview:
    """One Interview. It has to belong to this Job Application, or it's a 404."""
    return await service.get(user, application_id, interview_id)


@router.patch(
    "/{interview_id}",
    response_model=InterviewRead,
    responses=error_responses(
        JobApplicationNotFoundError,
        InterviewNotFoundError,
        InvalidStatusTransitionError,
        InterviewNotScheduledError,
        ApplicationClosedError,
    ),
)
async def update_interview(
    application_id: PathId,
    interview_id: PathId,
    data: InterviewUpdate,
    user: CurrentUser,
    service: InterviewServiceDep,
) -> Interview:
    """Reschedule an Interview or change its Status; only the fields sent are applied.

    Only a `scheduled` Interview can change its date. A new date means a new reminder.
    """
    return await service.update(user, application_id, interview_id, data)
