from typing import Any

from sqlalchemy import Select, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.job_application import ApplicationStatus, JobApplication


def _owned_by(application_id: int, owner_id: int) -> Select[tuple[JobApplication]]:
    return select(JobApplication).where(
        JobApplication.id == application_id, JobApplication.owner_id == owner_id
    )


class JobApplicationRepository:
    """Access to Job Applications. Every read is scoped to the Owner."""

    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def create(self, *, owner_id: int, **fields: Any) -> JobApplication:
        application = JobApplication(owner_id=owner_id, **fields)
        self._session.add(application)
        # flush sends the SQL without confirming it: the service decides when to commit.
        await self._session.flush()
        await self._session.refresh(application)
        return application

    async def get_for_owner(self, application_id: int, owner_id: int) -> JobApplication | None:
        return await self._session.scalar(_owned_by(application_id, owner_id))

    async def get_for_owner_for_update(
        self, application_id: int, owner_id: int
    ) -> JobApplication | None:
        """Locks the row until the transaction ends (Django's select_for_update)."""
        stmt = (
            _owned_by(application_id, owner_id)
            .with_for_update()
            # If the session already had the object in memory, overwrite it: after waiting
            # for the lock, what matters is what the other transaction left in the database.
            .execution_options(populate_existing=True)
        )
        return await self._session.scalar(stmt)

    async def list_for_owner(
        self,
        owner_id: int,
        *,
        status: ApplicationStatus | None,
        limit: int,
        offset: int,
    ) -> list[JobApplication]:
        stmt = (
            select(JobApplication)
            .where(JobApplication.owner_id == owner_id)
            .order_by(JobApplication.created_at.desc(), JobApplication.id.desc())
            .limit(limit)
            .offset(offset)
        )
        if status is not None:
            stmt = stmt.where(JobApplication.status == status)
        return list(await self._session.scalars(stmt))

    async def update(self, application: JobApplication, changes: dict[str, Any]) -> JobApplication:
        for field, value in changes.items():
            setattr(application, field, value)
        await self._session.flush()
        await self._session.refresh(application)
        return application

    async def delete(self, application: JobApplication) -> None:
        await self._session.delete(application)
        await self._session.flush()
