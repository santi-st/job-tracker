from collections.abc import Sequence
from dataclasses import dataclass

from app.models.interview import Interview
from app.models.job_application import ApplicationStatus, JobApplication
from app.models.user import User
from app.repositories.interview_repository import InterviewRepository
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
from app.services.application_status import (
    StatusOption,
    allowed_statuses,
    ensure_valid_transition,
    is_final,
)
from app.services.exceptions import JobApplicationNotFoundError
from app.services.ports import Clock, EventPublisher, UnitOfWork


@dataclass(frozen=True)
class JobApplicationDetails:
    """A Job Application plus what is derived instead of stored."""

    application: JobApplication
    next_interview: Interview | None

    @property
    def allowed_statuses(self) -> list[StatusOption]:
        return allowed_statuses(self.application.status)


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
        interviews: InterviewRepository,
        uow: UnitOfWork,
        publisher: EventPublisher,
        clock: Clock,
    ) -> None:
        self._applications = applications
        self._interviews = interviews
        self._uow = uow
        self._publisher = publisher
        self._clock = clock

    async def create(self, owner: User, data: JobApplicationCreate) -> JobApplicationDetails:
        application = await self._applications.create(owner_id=owner.id, **data.model_dump())
        # Before the commit, on purpose: the publisher is the outbox, so the Event is saved
        # in the same transaction as the change, or rolled back with it (ADR 0005).
        self._publisher.publish(build_application_created_event(application, owner))
        await self._uow.commit()
        # It was just created, so it can't have Interviews: no need to look for them.
        return JobApplicationDetails(application, next_interview=None)

    async def get(self, owner: User, application_id: int) -> JobApplicationDetails:
        return await self._with_details(owner, await self._get_owned(owner, application_id))

    async def list_applications(
        self, owner: User, filters: JobApplicationFilters
    ) -> list[JobApplicationDetails]:
        applications = await self._applications.list_for_owner(
            owner.id, status=filters.status, limit=filters.limit, offset=filters.offset
        )
        return await self._list_with_details(owner, applications)

    async def update(
        self, owner: User, application_id: int, data: JobApplicationUpdate
    ) -> JobApplicationDetails:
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
        # Read before committing: if it failed afterwards, the change would be saved but the
        # client would get an error.
        details = await self._with_details(owner, updated)
        if status_changed:
            # In the same commit as the change (outbox, ADR 0005).
            self._publisher.publish(build_status_changed_event(updated, owner, previous_status))
        await self._uow.commit()
        return details

    async def delete(self, owner: User, application_id: int) -> None:
        application = await self._get_owned(owner, application_id)
        await self._applications.delete(application)
        await self._uow.commit()

    async def _get_owned(self, owner: User, application_id: int) -> JobApplication:
        application = await self._applications.get_for_owner(application_id, owner.id)
        return ensure_application_found(application, application_id)

    async def _with_details(
        self, owner: User, application: JobApplication
    ) -> JobApplicationDetails:
        [details] = await self._list_with_details(owner, [application])
        return details

    async def _list_with_details(
        self, owner: User, applications: Sequence[JobApplication]
    ) -> list[JobApplicationDetails]:
        # A closed Job Application has no next Interview, even if nobody cancelled it.
        open_ids = [item.id for item in applications if not is_final(item.status)]
        # One query for all of them, not one per Job Application (N+1).
        next_interviews = await self._interviews.next_by_application(
            open_ids, owner.id, self._clock.now()
        )
        return [JobApplicationDetails(item, next_interviews.get(item.id)) for item in applications]
