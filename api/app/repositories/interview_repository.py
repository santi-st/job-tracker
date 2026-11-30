from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.interview import Interview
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
