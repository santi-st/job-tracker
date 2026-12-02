from collections.abc import Collection
from datetime import datetime
from typing import Any

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import contains_eager

from app.models.interview import Interview, InterviewStatus
from app.models.job_application import ApplicationStatus, JobApplication


class InterviewRepository:
    """Access to Interviews. Every read made for a User is scoped to them as Owner."""

    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def get_for_owner(self, interview_id: int, owner_id: int) -> Interview | None:
        # Interview has no owner_id: the Owner is the one of its Job Application.
        stmt = (
            select(Interview)
            .join(Interview.application)
            .where(Interview.id == interview_id, JobApplication.owner_id == owner_id)
        )
        return await self._session.scalar(stmt)

    async def list_for_application(self, application_id: int, owner_id: int) -> list[Interview]:
        stmt = (
            select(Interview)
            .join(Interview.application)
            .where(JobApplication.id == application_id, JobApplication.owner_id == owner_id)
            # `id` breaks ties, so the order is always the same.
            .order_by(Interview.scheduled_at, Interview.id)
        )
        return list(await self._session.scalars(stmt))

    async def next_by_application(
        self, application_ids: Collection[int], owner_id: int, now: datetime
    ) -> dict[int, Interview]:
        """Next Interview of each Job Application, all of them in a single query.

        Job Applications without one aren't in the result. `now` is a parameter, so that
        the caller decides it (and tests don't depend on the clock).
        """
        stmt = (
            select(Interview)
            .join(Interview.application)
            .where(
                Interview.application_id.in_(application_ids),
                JobApplication.owner_id == owner_id,
                Interview.status == InterviewStatus.SCHEDULED,
                Interview.scheduled_at >= now,
            )
            # DISTINCT ON (Postgres only): the first row of each group, according to
            # ORDER BY, which has to start with the column that defines the group.
            .distinct(Interview.application_id)
            .order_by(Interview.application_id, Interview.scheduled_at, Interview.id)
        )
        interviews = await self._session.scalars(stmt)
        return {interview.application_id: interview for interview in interviews}

    async def next_due_reminder(
        self,
        *,
        due_from: datetime,
        due_until: datetime,
        open_statuses: Collection[ApplicationStatus],
        after_id: int,
    ) -> Interview | None:
        """The next Interview whose reminder is due, locked until the transaction ends.

        Not scoped to an Owner: the worker reminds every User. It comes with its Job
        Application and Owner already loaded, which is what the reminder needs.
        Ordered by id, so that `after_id` can skip the ones already tried in this round.
        """
        stmt = (
            select(Interview)
            .join(Interview.application)
            .join(JobApplication.owner)
            .options(contains_eager(Interview.application).contains_eager(JobApplication.owner))
            .where(
                Interview.id > after_id,
                Interview.status == InterviewStatus.SCHEDULED,
                Interview.scheduled_at.between(due_from, due_until),
                # NULL-safe: plain `!=` with a NULL is never true, so "never reminded" would
                # never match.
                Interview.reminded_for.is_distinct_from(Interview.scheduled_at),
                JobApplication.status.in_(open_statuses),
            )
            .order_by(Interview.id)
            .limit(1)
            # Only the Interview row is locked, not its Job Application. SKIP LOCKED: a row
            # another worker is handling is skipped instead of waited for.
            .with_for_update(of=Interview, skip_locked=True)
        )
        return await self._session.scalar(stmt)

    async def create(self, *, application_id: int, scheduled_at: datetime) -> Interview:
        interview = Interview(application_id=application_id, scheduled_at=scheduled_at)
        self._session.add(interview)
        await self._session.flush()
        await self._session.refresh(interview)
        return interview

    async def update(self, interview: Interview, changes: dict[str, Any]) -> Interview:
        for field, value in changes.items():
            setattr(interview, field, value)
        await self._session.flush()
        await self._session.refresh(interview)
        return interview
