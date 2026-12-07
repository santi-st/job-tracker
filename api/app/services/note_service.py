from app.models.note import Note
from app.models.user import User
from app.repositories.job_application_repository import JobApplicationRepository
from app.repositories.note_repository import NoteRepository
from app.schemas.note import NoteCreate, NoteUpdate
from app.services.exceptions import NoteNotFoundError
from app.services.job_application_service import ensure_application_found
from app.services.ports import UnitOfWork


class NoteService:
    """Note use cases. They always act on behalf of an Owner.

    Unlike InterviewService, nothing here depends on the Job Application's Status: a Note
    can be added to a closed one (that's when "why they said no" gets written). So there's
    no rule to protect from a concurrent change, and no row lock.
    """

    def __init__(
        self, notes: NoteRepository, applications: JobApplicationRepository, uow: UnitOfWork
    ) -> None:
        self._notes = notes
        self._applications = applications
        self._uow = uow

    async def create(self, owner: User, application_id: int, data: NoteCreate) -> Note:
        await self._ensure_application(owner, application_id)
        note = await self._notes.create(application_id=application_id, body=data.body)
        await self._uow.commit()
        return note

    async def list_for_application(self, owner: User, application_id: int) -> list[Note]:
        # Without this check, a foreign Job Application would look like one without Notes.
        await self._ensure_application(owner, application_id)
        return await self._notes.list_for_application(application_id, owner.id)

    async def get(self, owner: User, application_id: int, note_id: int) -> Note:
        note = await self._notes.get_for_owner(note_id, owner.id)
        # One from another Job Application of the same Owner isn't under this URL either.
        if note is None or note.application_id != application_id:
            raise NoteNotFoundError(note_id)
        return note

    async def update(
        self, owner: User, application_id: int, note_id: int, data: NoteUpdate
    ) -> Note:
        note = await self.get(owner, application_id, note_id)
        updated = await self._notes.update(note, data.model_dump(exclude_unset=True))
        await self._uow.commit()
        return updated

    async def delete(self, owner: User, application_id: int, note_id: int) -> None:
        note = await self.get(owner, application_id, note_id)
        await self._notes.delete(note)
        await self._uow.commit()

    async def _ensure_application(self, owner: User, application_id: int) -> None:
        ensure_application_found(
            await self._applications.get_for_owner(application_id, owner.id), application_id
        )
