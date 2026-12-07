from unittest.mock import AsyncMock, Mock

import pytest

from app.models.job_application import ApplicationStatus, JobApplication
from app.models.note import Note
from app.models.user import User
from app.repositories.job_application_repository import JobApplicationRepository
from app.repositories.note_repository import NoteRepository
from app.schemas.note import NoteCreate, NoteUpdate
from app.services.exceptions import JobApplicationNotFoundError, NoteNotFoundError
from app.services.note_service import NoteService
from app.services.ports import UnitOfWork

OWNER = User(id=1, email="ana@example.com", hashed_password="x")
APPLICATION_ID = 10
NOTE_ID = 30


def make_note(application_id: int = APPLICATION_ID) -> Note:
    return Note(id=NOTE_ID, application_id=application_id, body="First call")


@pytest.fixture
def application() -> JobApplication:
    return JobApplication(
        id=APPLICATION_ID,
        owner_id=OWNER.id,
        company="Acme",
        position="Dev",
        status=ApplicationStatus.APPLIED,
    )


@pytest.fixture
def applications(application) -> AsyncMock:
    repo = AsyncMock(spec=JobApplicationRepository)
    repo.get_for_owner.return_value = application
    return repo


@pytest.fixture
def notes() -> AsyncMock:
    repo = AsyncMock(spec=NoteRepository)
    repo.create.return_value = make_note()
    repo.get_for_owner.return_value = make_note()
    repo.update.side_effect = lambda note, changes: note
    return repo


@pytest.fixture
def uow() -> AsyncMock:
    return AsyncMock(spec=UnitOfWork)


@pytest.fixture
def service(notes, applications, uow) -> NoteService:
    return NoteService(notes, applications, uow)


@pytest.fixture
def calls(notes, applications, uow) -> Mock:
    calls = Mock()
    calls.attach_mock(notes, "notes")
    calls.attach_mock(applications, "applications")
    calls.attach_mock(uow, "uow")
    return calls


def call_names(calls: Mock) -> list[str]:
    return [name for name, _, _ in calls.mock_calls]


# --- create ---


async def test_create_saves_the_note_in_the_owners_application(service, notes, calls):
    note = await service.create(OWNER, APPLICATION_ID, NoteCreate(body="Salary 80-90k"))

    notes.create.assert_awaited_once_with(application_id=APPLICATION_ID, body="Salary 80-90k")
    assert note is notes.create.return_value
    assert call_names(calls) == ["applications.get_for_owner", "notes.create", "uow.commit"]


@pytest.mark.parametrize("status", [ApplicationStatus.REJECTED, ApplicationStatus.WITHDRAWN])
async def test_a_closed_application_still_takes_notes(service, application, notes, status):
    # Unlike Interviews: "why they said no" is exactly what you want to write down.
    application.status = status

    await service.create(OWNER, APPLICATION_ID, NoteCreate(body="Feedback: wanted more Go"))

    notes.create.assert_awaited_once()


async def test_create_does_not_lock_the_application(service, applications):
    # No rule here depends on the Job Application's state, so there's no race to prevent.
    await service.create(OWNER, APPLICATION_ID, NoteCreate(body="First call"))

    applications.get_for_owner_for_update.assert_not_called()


async def test_create_in_a_foreign_application_is_not_found(service, applications, calls):
    applications.get_for_owner.return_value = None

    with pytest.raises(JobApplicationNotFoundError):
        await service.create(OWNER, APPLICATION_ID, NoteCreate(body="First call"))

    applications.get_for_owner.assert_awaited_once_with(APPLICATION_ID, OWNER.id)
    assert call_names(calls) == ["applications.get_for_owner"]


# --- list ---


async def test_list_returns_the_notes_of_the_application(service, notes):
    notes.list_for_application.return_value = [make_note()]

    result = await service.list_for_application(OWNER, APPLICATION_ID)

    notes.list_for_application.assert_awaited_once_with(APPLICATION_ID, OWNER.id)
    assert result == notes.list_for_application.return_value


async def test_list_of_a_foreign_application_is_not_found(service, applications):
    # Without this, someone else's Job Application would look like one without Notes.
    applications.get_for_owner.return_value = None

    with pytest.raises(JobApplicationNotFoundError):
        await service.list_for_application(OWNER, APPLICATION_ID)


# --- get ---


async def test_get_returns_the_owners_note(service, notes):
    note = await service.get(OWNER, APPLICATION_ID, NOTE_ID)

    notes.get_for_owner.assert_awaited_once_with(NOTE_ID, OWNER.id)
    assert note is notes.get_for_owner.return_value


async def test_get_a_foreign_note_is_not_found(service, notes):
    notes.get_for_owner.return_value = None

    with pytest.raises(NoteNotFoundError):
        await service.get(OWNER, APPLICATION_ID, NOTE_ID)


async def test_get_a_note_of_another_of_your_applications_is_not_found(service, notes):
    # It's yours, but not under this URL.
    notes.get_for_owner.return_value = make_note(application_id=APPLICATION_ID + 1)

    with pytest.raises(NoteNotFoundError):
        await service.get(OWNER, APPLICATION_ID, NOTE_ID)


# --- update ---


async def test_update_changes_only_what_was_sent_and_commits(service, notes, calls):
    await service.update(OWNER, APPLICATION_ID, NOTE_ID, NoteUpdate(body="Second call"))

    note, changes = notes.update.await_args.args
    assert (note.id, changes) == (NOTE_ID, {"body": "Second call"})
    assert call_names(calls) == ["notes.get_for_owner", "notes.update", "uow.commit"]


async def test_an_empty_update_changes_nothing(service, notes):
    # The unsent body defaults to None: passing it on would write NULL into the column.
    await service.update(OWNER, APPLICATION_ID, NOTE_ID, NoteUpdate())

    _, changes = notes.update.await_args.args
    assert changes == {}


async def test_update_a_foreign_note_changes_nothing(service, notes, calls):
    notes.get_for_owner.return_value = None

    with pytest.raises(NoteNotFoundError):
        await service.update(OWNER, APPLICATION_ID, NOTE_ID, NoteUpdate(body="Hijacked"))

    assert call_names(calls) == ["notes.get_for_owner"]


# --- delete ---


async def test_delete_removes_the_note_and_commits(service, notes, calls):
    await service.delete(OWNER, APPLICATION_ID, NOTE_ID)

    [note] = notes.delete.await_args.args
    assert note.id == NOTE_ID
    assert call_names(calls) == ["notes.get_for_owner", "notes.delete", "uow.commit"]


async def test_delete_a_foreign_note_deletes_nothing(service, notes, calls):
    notes.get_for_owner.return_value = None

    with pytest.raises(NoteNotFoundError):
        await service.delete(OWNER, APPLICATION_ID, NOTE_ID)

    assert call_names(calls) == ["notes.get_for_owner"]
