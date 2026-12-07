import pytest
from sqlalchemy import func, select

from app.models.note import Note
from app.repositories.job_application_repository import JobApplicationRepository
from app.repositories.note_repository import NoteRepository
from app.repositories.user_repository import UserRepository


@pytest.fixture
async def owner(session):
    return await UserRepository(session).create(
        email="ana@example.com", hashed_password="hash", full_name=None
    )


@pytest.fixture
async def stranger(session):
    return await UserRepository(session).create(
        email="otro@example.com", hashed_password="hash", full_name=None
    )


async def create_application(session, owner):
    return await JobApplicationRepository(session).create(
        owner_id=owner.id, company="Acme", position="Dev"
    )


@pytest.fixture
async def application(session, owner):
    return await create_application(session, owner)


@pytest.fixture
def repo(session) -> NoteRepository:
    return NoteRepository(session)


async def test_create_saves_the_note_in_its_application(repo, application):
    note = await repo.create(application_id=application.id, body="Salary range 80-90k")

    assert (note.application_id, note.body) == (application.id, "Salary range 80-90k")
    assert note.created_at is not None


async def test_get_for_owner_finds_the_owners_note(repo, application, owner):
    note = await repo.create(application_id=application.id, body="First call")

    assert await repo.get_for_owner(note.id, owner.id) == note


async def test_get_for_owner_does_not_find_another_users_note(repo, application, stranger):
    note = await repo.create(application_id=application.id, body="First call")

    assert await repo.get_for_owner(note.id, stranger.id) is None


async def test_list_shows_the_newest_note_first(repo, application, owner):
    first = await repo.create(application_id=application.id, body="First call")
    second = await repo.create(application_id=application.id, body="Second call")

    assert await repo.list_for_application(application.id, owner.id) == [second, first]


async def test_list_only_shows_notes_of_that_application(repo, session, application, owner):
    other = await create_application(session, owner)
    note = await repo.create(application_id=application.id, body="Mine")
    await repo.create(application_id=other.id, body="Of the other one")

    assert await repo.list_for_application(application.id, owner.id) == [note]


async def test_list_of_another_users_application_is_empty(repo, application, stranger):
    await repo.create(application_id=application.id, body="First call")

    assert await repo.list_for_application(application.id, stranger.id) == []


async def test_update_changes_the_body(repo, application):
    note = await repo.create(application_id=application.id, body="Frist call")

    updated = await repo.update(note, {"body": "First call"})

    assert updated.body == "First call"


async def test_delete_removes_the_note(repo, session, application, owner):
    note = await repo.create(application_id=application.id, body="First call")

    await repo.delete(note)

    assert await repo.get_for_owner(note.id, owner.id) is None


async def test_deleting_the_application_deletes_its_notes(repo, session, application):
    await repo.create(application_id=application.id, body="First call")

    await JobApplicationRepository(session).delete(application)

    assert await session.scalar(select(func.count()).select_from(Note)) == 0
