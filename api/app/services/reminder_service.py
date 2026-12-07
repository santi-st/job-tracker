from datetime import timedelta

from app.models.interview import Interview
from app.models.job_application import ApplicationStatus
from app.repositories.interview_repository import InterviewRepository
from app.schemas.events import (
    InterviewReminderData,
    InterviewReminderEvent,
    Recipient,
    reminder_event_id,
)
from app.services.application_status import is_final
from app.services.ports import Clock, EventPublisher, UnitOfWork

# A Job Application in a final Status gets no reminders (CONTEXT.md, Reminder).
OPEN_STATUSES = frozenset(status for status in ApplicationStatus if not is_final(status))


def build_reminder_event(interview: Interview) -> InterviewReminderEvent:
    application = interview.application
    return InterviewReminderEvent(
        event_id=reminder_event_id(interview.id, interview.scheduled_at),
        recipient=Recipient(email=application.owner.email),
        data=InterviewReminderData(
            application_id=application.id,
            interview_id=interview.id,
            company=application.company,
            position=application.position,
            scheduled_at=interview.scheduled_at,
        ),
    )


class ReminderService:
    """Queues the Reminders that are due. Acts for every User, not for one Owner.

    Doesn't send anything: it puts each Reminder in the outbox and marks its Interview,
    in one commit. The outbox relay delivers them (ADR 0005), with the same retries as
    every other Event.
    """

    def __init__(
        self,
        interviews: InterviewRepository,
        uow: UnitOfWork,
        publisher: EventPublisher,
        clock: Clock,
        *,
        window: timedelta,
    ) -> None:
        self._interviews = interviews
        self._uow = uow
        self._publisher = publisher
        self._clock = clock
        self._window = window

    async def queue_due_reminders(self) -> int:
        """Returns how many Reminders were queued."""
        now = self._clock.now()
        due = await self._interviews.list_due_reminders(
            due_from=now, due_until=now + self._window, open_statuses=OPEN_STATUSES
        )
        if not due:
            return 0
        for interview in due:
            self._publisher.publish(build_reminder_event(interview))
            await self._interviews.update(interview, {"notified": True})
        # One commit for the whole round: each Interview is marked if and only if its
        # Reminder is in the outbox. No "sent but not marked" case left.
        await self._uow.commit()
        return len(due)
