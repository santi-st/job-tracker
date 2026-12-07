from typing import Any

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.job_application import JobApplication
from app.models.note import Note


class NoteRepository:
    """Access to Notes. Every read is scoped to an Owner, through the Job Application."""

    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def get_for_owner(self, note_id: int, owner_id: int) -> Note | None:
        stmt = (
            select(Note)
            .join(Note.application)
            .where(Note.id == note_id, JobApplication.owner_id == owner_id)
        )
        return await self._session.scalar(stmt)

    async def list_for_application(self, application_id: int, owner_id: int) -> list[Note]:
        stmt = (
            select(Note)
            .join(Note.application)
            .where(JobApplication.id == application_id, JobApplication.owner_id == owner_id)
            # Newest first: the last conversation is the one you want to read. `id` breaks
            # ties (two Notes saved in one transaction share created_at).
            .order_by(Note.created_at.desc(), Note.id.desc())
        )
        return list(await self._session.scalars(stmt))

    async def create(self, *, application_id: int, body: str) -> Note:
        note = Note(application_id=application_id, body=body)
        self._session.add(note)
        await self._session.flush()
        await self._session.refresh(note)
        return note

    async def update(self, note: Note, changes: dict[str, Any]) -> Note:
        for field, value in changes.items():
            setattr(note, field, value)
        await self._session.flush()
        await self._session.refresh(note)
        return note

    async def delete(self, note: Note) -> None:
        await self._session.delete(note)
        await self._session.flush()
