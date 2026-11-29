from typing import Annotated

from fastapi import APIRouter, Query, status

from app.core.deps import CurrentUser, JobApplicationServiceDep
from app.models.job_application import JobApplication
from app.schemas.job_application import (
    JobApplicationCreate,
    JobApplicationFilters,
    JobApplicationRead,
    JobApplicationUpdate,
)

router = APIRouter(prefix="/applications", tags=["applications"])


@router.post("", response_model=JobApplicationRead, status_code=status.HTTP_201_CREATED)
async def create_application(
    data: JobApplicationCreate, user: CurrentUser, service: JobApplicationServiceDep
) -> JobApplication:
    return await service.create(user, data)


@router.get("", response_model=list[JobApplicationRead])
async def list_applications(
    filters: Annotated[JobApplicationFilters, Query()],
    user: CurrentUser,
    service: JobApplicationServiceDep,
) -> list[JobApplication]:
    return await service.list_applications(user, filters)


@router.get("/{application_id}", response_model=JobApplicationRead)
async def get_application(
    application_id: int, user: CurrentUser, service: JobApplicationServiceDep
) -> JobApplication:
    return await service.get(user, application_id)


@router.patch("/{application_id}", response_model=JobApplicationRead)
async def update_application(
    application_id: int,
    data: JobApplicationUpdate,
    user: CurrentUser,
    service: JobApplicationServiceDep,
) -> JobApplication:
    return await service.update(user, application_id, data)


@router.delete("/{application_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_application(
    application_id: int, user: CurrentUser, service: JobApplicationServiceDep
) -> None:
    await service.delete(user, application_id)
