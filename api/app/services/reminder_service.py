from dataclasses import dataclass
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
from app.services.ports import Clock, EventSender, UnitOfWork

# A Job Application in a final Status gets no reminders (CONTEXT.md, Reminder).
OPEN_STATUSES = frozenset(status for status in ApplicationStatus if not is_final(status))


@dataclass(frozen=True)
class ReminderRound:
    """What one round did, for the worker to log."""

    sent: int
    failed: int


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
    """Sends the Reminders that are due. Acts for every User, not for one Owner.

    Called by the worker, not by a request: that's why it sends with an EventSender (it
    waits for the result) instead of publishing in the background.
    """

    def __init__(
        self,
        interviews: InterviewRepository,
        uow: UnitOfWork,
        sender: EventSender,
        clock: Clock,
        *,
        window: timedelta,
    ) -> None:
        self._interviews = interviews
        self._uow = uow
        self._sender = sender
        self._clock = clock
        self._window = window

    async def send_due_reminders(self) -> ReminderRound:
        now = self._clock.now()
        due = await self._interviews.list_due_reminders(
            due_from=now, due_until=now + self._window, open_statuses=OPEN_STATUSES
        )
        sent = 0
        for interview in due:
            # Send first, mark afterwards (at-least-once): a crash in between sends it again
            # next round, and the notifier drops the repeat by its event_id. The other
            # order would lose the reminder instead.
            if await self._sender.send(build_reminder_event(interview)):
                await self._interviews.update(interview, {"notified": True})
                # One commit per Interview: if the round stops halfway, what was already
                # sent stays marked.
                await self._uow.commit()
                sent += 1
            # Not delivered: not marked, so it's still due and the next round retries it.
        return ReminderRound(sent=sent, failed=len(due) - sent)
