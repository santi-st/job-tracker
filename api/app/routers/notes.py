from fastapi import APIRouter, status

from app.core.deps import CurrentUser, NoteServiceDep
from app.models.note import Note
from app.routers.params import PathId
from app.routers.responses import PROTECTED, error_responses
from app.schemas.note import NoteCreate, NoteRead, NoteUpdate
from app.services.exceptions import JobApplicationNotFoundError, NoteNotFoundError

# Nested like Interviews: a Note only exists within its Job Application, so every
# endpoint can answer the Job Application's 404.
router = APIRouter(
    prefix="/applications/{application_id}/notes",
    tags=["notes"],
    responses={**PROTECTED, **error_responses(JobApplicationNotFoundError)},
)

_NOTE_NOT_FOUND = error_responses(JobApplicationNotFoundError, NoteNotFoundError)


@router.post("", response_model=NoteRead, status_code=status.HTTP_201_CREATED)
async def create_note(
    application_id: PathId, data: NoteCreate, user: CurrentUser, service: NoteServiceDep
) -> Note:
    """Write down a conversation with a recruiter or interviewer. A closed Job Application
    still takes Notes: that's when the feedback arrives."""
    return await service.create(user, application_id, data)


@router.get("", response_model=list[NoteRead])
async def list_notes(
    application_id: PathId, user: CurrentUser, service: NoteServiceDep
) -> list[Note]:
    """Every Note of a Job Application, newest first."""
    return await service.list_for_application(user, application_id)


@router.get("/{note_id}", response_model=NoteRead, responses=_NOTE_NOT_FOUND)
async def get_note(
    application_id: PathId, note_id: PathId, user: CurrentUser, service: NoteServiceDep
) -> Note:
    """One Note. It has to belong to this Job Application, or it's a 404."""
    return await service.get(user, application_id, note_id)


@router.patch("/{note_id}", response_model=NoteRead, responses=_NOTE_NOT_FOUND)
async def update_note(
    application_id: PathId,
    note_id: PathId,
    data: NoteUpdate,
    user: CurrentUser,
    service: NoteServiceDep,
) -> Note:
    """Edit a Note's text."""
    return await service.update(user, application_id, note_id, data)


@router.delete("/{note_id}", status_code=status.HTTP_204_NO_CONTENT, responses=_NOTE_NOT_FOUND)
async def delete_note(
    application_id: PathId, note_id: PathId, user: CurrentUser, service: NoteServiceDep
) -> None:
    """Delete a Note."""
    await service.delete(user, application_id, note_id)
