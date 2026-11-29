from app.models.job_application import JobApplication
from app.models.user import User
from app.repositories.job_application_repository import JobApplicationRepository
from app.schemas.events import ApplicationCreatedData, ApplicationCreatedEvent, Recipient
from app.schemas.job_application import (
    JobApplicationCreate,
    JobApplicationFilters,
    JobApplicationUpdate,
)
from app.services.exceptions import JobApplicationNotFoundError
from app.services.ports import EventPublisher


def build_application_created_event(
    application: JobApplication, owner: User
) -> ApplicationCreatedEvent:
    return ApplicationCreatedEvent(
        recipient=Recipient(email=owner.email),
        data=ApplicationCreatedData(
            application_id=application.id,
            company=application.company,
            position=application.position,
        ),
    )


class JobApplicationService:
    """Job Application use cases. They always act on behalf of an Owner."""

    def __init__(self, applications: JobApplicationRepository, publisher: EventPublisher) -> None:
        self._applications = applications
        self._publisher = publisher

    async def create(self, owner: User, data: JobApplicationCreate) -> JobApplication:
        application = await self._applications.create(owner_id=owner.id, **data.model_dump())
        # Published after persisting: we don't announce something that wasn't saved.
        self._publisher.publish(build_application_created_event(application, owner))
        return application

    async def get(self, owner: User, application_id: int) -> JobApplication:
        application = await self._applications.get_for_owner(application_id, owner.id)
        if application is None:
            raise JobApplicationNotFoundError(application_id)
        return application

    async def list_applications(
        self, owner: User, filters: JobApplicationFilters
    ) -> list[JobApplication]:
        return await self._applications.list_for_owner(
            owner.id, status=filters.status, limit=filters.limit, offset=filters.offset
        )

    async def update(
        self, owner: User, application_id: int, data: JobApplicationUpdate
    ) -> JobApplication:
        application = await self.get(owner, application_id)
        # exclude_unset: only the fields present in the body (PATCH semantics).
        return await self._applications.update(application, data.model_dump(exclude_unset=True))

    async def delete(self, owner: User, application_id: int) -> None:
        application = await self.get(owner, application_id)
        await self._applications.delete(application)
