from app.models.job_application import ApplicationStatus, JobApplication
from app.models.user import User
from app.repositories.job_application_repository import JobApplicationRepository
from app.schemas.events import (
    ApplicationCreatedData,
    ApplicationCreatedEvent,
    ApplicationStatusChangedData,
    ApplicationStatusChangedEvent,
    Recipient,
)
from app.schemas.job_application import (
    JobApplicationCreate,
    JobApplicationFilters,
    JobApplicationUpdate,
)
from app.services.application_status import ensure_valid_transition
from app.services.exceptions import JobApplicationNotFoundError
from app.services.ports import EventPublisher, UnitOfWork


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


def build_status_changed_event(
    application: JobApplication, owner: User, previous_status: ApplicationStatus
) -> ApplicationStatusChangedEvent:
    return ApplicationStatusChangedEvent(
        recipient=Recipient(email=owner.email),
        data=ApplicationStatusChangedData(
            application_id=application.id,
            company=application.company,
            position=application.position,
            from_status=previous_status,
            to_status=application.status,
        ),
    )


def ensure_application_found(
    application: JobApplication | None, application_id: int
) -> JobApplication:
    if application is None:
        raise JobApplicationNotFoundError(application_id)
    return application


class JobApplicationService:
    """Job Application use cases. They always act on behalf of an Owner."""

    def __init__(
        self,
        applications: JobApplicationRepository,
        uow: UnitOfWork,
        publisher: EventPublisher,
    ) -> None:
        self._applications = applications
        self._uow = uow
        self._publisher = publisher

    async def create(self, owner: User, data: JobApplicationCreate) -> JobApplication:
        application = await self._applications.create(owner_id=owner.id, **data.model_dump())
        await self._uow.commit()
        # Published after committing: we don't announce something that could be rolled back.
        self._publisher.publish(build_application_created_event(application, owner))
        return application

    async def get(self, owner: User, application_id: int) -> JobApplication:
        application = await self._applications.get_for_owner(application_id, owner.id)
        return ensure_application_found(application, application_id)

    async def list_applications(
        self, owner: User, filters: JobApplicationFilters
    ) -> list[JobApplication]:
        return await self._applications.list_for_owner(
            owner.id, status=filters.status, limit=filters.limit, offset=filters.offset
        )

    async def update(
        self, owner: User, application_id: int, data: JobApplicationUpdate
    ) -> JobApplication:
        # Locked: a concurrent update waits here and then validates against the new Status,
        # instead of both deciding from the same old one.
        application = ensure_application_found(
            await self._applications.get_for_owner_for_update(application_id, owner.id),
            application_id,
        )
        # exclude_unset: only the fields present in the body (PATCH semantics).
        changes = data.model_dump(exclude_unset=True)
        # Taken before saving: the repository mutates `application` in place.
        previous_status = application.status
        # No Status in the body means it stays as it is.
        new_status = changes.get("status", previous_status)
        status_changed = new_status != previous_status

        if status_changed:
            ensure_valid_transition(previous_status, new_status)
        updated = await self._applications.update(application, changes)
        await self._uow.commit()
        if status_changed:
            self._publisher.publish(build_status_changed_event(updated, owner, previous_status))
        return updated

    async def delete(self, owner: User, application_id: int) -> None:
        application = await self.get(owner, application_id)
        await self._applications.delete(application)
        await self._uow.commit()
