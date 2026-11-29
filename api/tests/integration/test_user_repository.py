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
