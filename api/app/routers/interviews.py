from fastapi import APIRouter, status

from app.core.deps import CurrentUser, InterviewServiceDep
from app.routers.params import PathId
from app.routers.responses import PROTECTED, error_responses
from app.schemas.interview import InterviewCreate, InterviewDetailsRead, InterviewUpdate
from app.services.exceptions import (
    ApplicationClosedError,
    InterviewNotFoundError,
    InterviewNotScheduledError,
    InvalidStatusTransitionError,
    JobApplicationNotFoundError,
)
from app.services.interview_service import InterviewDetails

# Nested: an Interview only exists within its Job Application. Every endpoint below
# receives the `application_id` of the prefix, so every one can answer its 404.
router = APIRouter(
    prefix="/applications/{application_id}/interviews",
    tags=["interviews"],
    responses={**PROTECTED, **error_responses(JobApplicationNotFoundError)},
)


def _to_read(details: InterviewDetails) -> InterviewDetailsRead:
    return InterviewDetailsRead.build(
        details.interview, details.allowed_statuses, details.can_reschedule
    )


@router.post(
    "",
    response_model=InterviewDetailsRead,
    status_code=status.HTTP_201_CREATED,
    responses=error_responses(JobApplicationNotFoundError, ApplicationClosedError),
)
async def create_interview(
    application_id: PathId, data: InterviewCreate, user: CurrentUser, service: InterviewServiceDep
) -> InterviewDetailsRead:
    """Schedule an Interview. The first one moves an `applied` Job Application to
    `interviewing`. A reminder is sent shortly before `scheduled_at`."""
    return _to_read(await service.create(user, application_id, data))


@router.get("", response_model=list[InterviewDetailsRead])
async def list_interviews(
    application_id: PathId, user: CurrentUser, service: InterviewServiceDep
) -> list[InterviewDetailsRead]:
    """Every Interview of a Job Application, in any Status."""
    return [_to_read(item) for item in await service.list_for_application(user, application_id)]


@router.get(
    "/{interview_id}",
    response_model=InterviewDetailsRead,
    responses=error_responses(JobApplicationNotFoundError, InterviewNotFoundError),
)
async def get_interview(
    application_id: PathId, interview_id: PathId, user: CurrentUser, service: InterviewServiceDep
) -> InterviewDetailsRead:
    """One Interview. It has to belong to this Job Application, or it's a 404."""
    return _to_read(await service.get(user, application_id, interview_id))


@router.patch(
    "/{interview_id}",
    response_model=InterviewDetailsRead,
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
) -> InterviewDetailsRead:
    """Reschedule an Interview or change its Status; only the fields sent are applied.

    Only a `scheduled` Interview can change its date. A new date means a new reminder.
    """
    return _to_read(await service.update(user, application_id, interview_id, data))
