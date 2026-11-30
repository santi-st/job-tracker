import pytest
from sqlalchemy.exc import IntegrityError

from app.repositories.exceptions import DuplicateEntryError
from app.repositories.user_repository import UserRepository


async def test_create_assigns_id_and_creation_date(session):
    repo = UserRepository(session)

    user = await repo.create(email="ana@example.com", hashed_password="hash", full_name="Ana")

    assert user.id is not None
    assert user.created_at is not None


async def test_get_by_email_finds_the_created_user(session):
    repo = UserRepository(session)
    created = await repo.create(email="ana@example.com", hashed_password="hash", full_name=None)

    assert await repo.get_by_email("ana@example.com") == created


async def test_get_by_email_returns_none_for_unknown_email(session):
    assert await UserRepository(session).get_by_email("nobody@example.com") is None


async def test_get_by_id_returns_none_for_unknown_id(session):
    assert await UserRepository(session).get_by_id(999_999) is None


async def test_create_rejects_a_duplicate_email(session):
    repo = UserRepository(session)
    await repo.create(email="ana@example.com", hashed_password="hash", full_name=None)

    with pytest.raises(DuplicateEntryError):
        await repo.create(email="ana@example.com", hashed_password="other", full_name=None)


async def test_session_stays_usable_after_a_duplicate_email(session):
    repo = UserRepository(session)
    first = await repo.create(email="ana@example.com", hashed_password="hash", full_name=None)
    with pytest.raises(DuplicateEntryError):
        await repo.create(email="ana@example.com", hashed_password="other", full_name=None)

    assert await repo.get_by_email("ana@example.com") == first


async def test_create_leaves_the_commit_to_the_caller(session):
    repo = UserRepository(session)
    await repo.create(email="ana@example.com", hashed_password="hash", full_name=None)

    await session.rollback()

    assert await repo.get_by_email("ana@example.com") is None


async def test_duplicate_email_keeps_the_rest_of_the_transaction(session):
    repo = UserRepository(session)
    await repo.create(email="ana@example.com", hashed_password="hash", full_name=None)
    await session.commit()
    pending = await repo.create(email="beto@example.com", hashed_password="hash", full_name=None)

    with pytest.raises(DuplicateEntryError):
        await repo.create(email="ana@example.com", hashed_password="other", full_name=None)

    assert await repo.get_by_email("beto@example.com") == pending


async def test_create_does_not_hide_other_integrity_errors(session):
    # A NOT NULL violation is a bug in our code, not a duplicate: it must not become a 409.
    with pytest.raises(IntegrityError):
        await UserRepository(session).create(email=None, hashed_password="hash", full_name=None)
