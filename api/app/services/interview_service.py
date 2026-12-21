from dataclasses import dataclass

from app.models.interview import Interview, InterviewStatus
from app.models.job_application import ApplicationStatus, JobApplication
from app.models.user import User
from app.repositories.interview_repository import InterviewRepository
from app.repositories.job_application_repository import JobApplicationRepository
from app.schemas.interview import InterviewCreate, InterviewUpdate
from app.services.application_status import ensure_can_schedule_interview
from app.services.exceptions import InterviewNotFoundError
from app.services.interview_status import (
    InterviewState,
    allowed_interview_statuses,
    can_reschedule,
    ensure_can_update_interview,
)
from app.services.job_application_service import (
    build_status_changed_event,
    ensure_application_found,
)
from app.services.ports import EventPublisher, UnitOfWork


@dataclass(frozen=True)
class InterviewDetails:
    """An Interview plus what it allows now, which depends on its Job Application's Status."""

    interview: Interview
    application_status: ApplicationStatus

    @property
    def allowed_statuses(self) -> list[InterviewStatus]:
        return allowed_interview_statuses(self.application_status, self.interview.status)

    @property
    def can_reschedule(self) -> bool:
        return can_reschedule(self.application_status, self.interview.status)


class InterviewService:
    """Interview use cases. They always act on behalf of an Owner.

    Uses the Job Application REPOSITORY and not JobApplicationService: that service
    commits on its own, and each use case here has to be a single commit.
    """

    def __init__(
        self,
        interviews: InterviewRepository,
        applications: JobApplicationRepository,
        uow: UnitOfWork,
        publisher: EventPublisher,
    ) -> None:
        self._interviews = interviews
        self._applications = applications
        self._uow = uow
        self._publisher = publisher

    async def create(
        self, owner: User, application_id: int, data: InterviewCreate
    ) -> InterviewDetails:
        application = await self._lock_application(owner, application_id)
        ensure_can_schedule_interview(application.status)
        # Taken before saving: the repository mutates `application` in place.
        previous_status = application.status
        # The first Interview is what starts the interviewing phase.
        starts_interviewing = previous_status is ApplicationStatus.APPLIED

        interview = await self._interviews.create(
            application_id=application_id, scheduled_at=data.scheduled_at
        )
        if starts_interviewing:
            await self._applications.update(application, {"status": ApplicationStatus.INTERVIEWING})
            # In the same commit as the Interview and the new Status (outbox, ADR 0005).
            self._publisher.publish(build_status_changed_event(application, owner, previous_status))
        await self._uow.commit()
        return InterviewDetails(interview, application.status)

    async def get(self, owner: User, application_id: int, interview_id: int) -> InterviewDetails:
        interview = await self._get_interview(owner, application_id, interview_id)
        application = ensure_application_found(
            await self._applications.get_for_owner(application_id, owner.id), application_id
        )
        return InterviewDetails(interview, application.status)

    async def _get_interview(
        self, owner: User, application_id: int, interview_id: int
    ) -> Interview:
        interview = await self._interviews.get_for_owner(interview_id, owner.id)
        # One from another Job Application of the same Owner isn't under this URL either.
        if interview is None or interview.application_id != application_id:
            raise InterviewNotFoundError(interview_id)
        return interview

    async def list_for_application(
        self, owner: User, application_id: int
    ) -> list[InterviewDetails]:
        # Without this check, a foreign Job Application would look like one without Interviews.
        application = ensure_application_found(
            await self._applications.get_for_owner(application_id, owner.id), application_id
        )
        interviews = await self._interviews.list_for_application(application_id, owner.id)
        return [InterviewDetails(interview, application.status) for interview in interviews]

    async def update(
        self, owner: User, application_id: int, interview_id: int, data: InterviewUpdate
    ) -> InterviewDetails:
        application = await self._lock_application(owner, application_id)
        # Read AFTER the lock: before it, another request could still be changing it.
        interview = await self._get_interview(owner, application_id, interview_id)
        changes = data.model_dump(exclude_unset=True)
        new = InterviewState(
            changes.get("status", interview.status),
            changes.get("scheduled_at", interview.scheduled_at),
        )
        ensure_can_update_interview(
            application_status=application.status,
            current=InterviewState(interview.status, interview.scheduled_at),
            new=new,
        )
        if new.scheduled_at != interview.scheduled_at:
            # The reminder that was sent was for the old date: the new one needs its own.
            changes["notified"] = False
        updated = await self._interviews.update(interview, changes)
        await self._uow.commit()
        return InterviewDetails(updated, application.status)

    async def _lock_application(self, owner: User, application_id: int) -> JobApplication:
        # Every write locks the Job Application, even those that only touch an Interview:
        # everyone queues on the same row, so the rules are never checked against stale data.
        return ensure_application_found(
            await self._applications.get_for_owner_for_update(application_id, owner.id),
            application_id,
        )
