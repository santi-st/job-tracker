from collections.abc import Collection
from datetime import datetime
from typing import Any

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.interview import Interview, InterviewStatus
from app.models.job_application import JobApplication


class InterviewRepository:
    """Access to Interviews. Every read is scoped to the Owner."""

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
