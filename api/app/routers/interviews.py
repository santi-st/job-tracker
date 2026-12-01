from fastapi import APIRouter, status

from app.core.deps import CurrentUser, InterviewServiceDep
from app.models.interview import Interview
from app.routers.params import PathId
from app.schemas.interview import InterviewCreate, InterviewRead, InterviewUpdate

# Nested: an Interview only exists within its Job Application. Every endpoint below
# receives the `application_id` of the prefix.
router = APIRouter(prefix="/applications/{application_id}/interviews", tags=["interviews"])


@router.post("", response_model=InterviewRead, status_code=status.HTTP_201_CREATED)
async def create_interview(
    application_id: PathId, data: InterviewCreate, user: CurrentUser, service: InterviewServiceDep
) -> Interview:
    return await service.create(user, application_id, data)


@router.get("", response_model=list[InterviewRead])
async def list_interviews(
    application_id: PathId, user: CurrentUser, service: InterviewServiceDep
) -> list[Interview]:
    return await service.list_for_application(user, application_id)


@router.get("/{interview_id}", response_model=InterviewRead)
async def get_interview(
    application_id: PathId, interview_id: PathId, user: CurrentUser, service: InterviewServiceDep
) -> Interview:
    return await service.get(user, application_id, interview_id)


@router.patch("/{interview_id}", response_model=InterviewRead)
async def update_interview(
    application_id: PathId,
    interview_id: PathId,
    data: InterviewUpdate,
    user: CurrentUser,
    service: InterviewServiceDep,
) -> Interview:
    return await service.update(user, application_id, interview_id, data)
