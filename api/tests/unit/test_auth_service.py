from unittest.mock import AsyncMock, Mock

import pytest

from app.core.security import (
    DUMMY_PASSWORD_HASH,
    TokenConfig,
    create_access_token,
    decode_access_token,
    hash_password,
)
from app.models.user import User
from app.repositories.exceptions import DuplicateEntryError
from app.repositories.user_repository import UserRepository
from app.schemas.user import UserCreate
from app.services.auth_service import AuthService
from app.services.exceptions import (
    EmailAlreadyRegisteredError,
    InvalidCredentialsError,
    NotAuthenticatedError,
)
from app.services.ports import UnitOfWork

CONFIG = TokenConfig(
    secret="test-secret-with-enough-length-1234", algorithm="HS256", expire_minutes=30
)


@pytest.fixture
def users() -> AsyncMock:
    # spec=UserRepository: the mock fails if the service calls a method that doesn't exist.
    repo = AsyncMock(spec=UserRepository)
    repo.get_by_email.return_value = None
    return repo


@pytest.fixture
def uow() -> AsyncMock:
    return AsyncMock(spec=UnitOfWork)


@pytest.fixture
def service(users: AsyncMock, uow: AsyncMock) -> AuthService:
    return AuthService(users, uow, CONFIG)


async def make_user(user_id: int = 1, password: str = "s3cret-pass") -> User:
    return User(id=user_id, email="ana@example.com", hashed_password=await hash_password(password))


async def test_register_commits_after_creating_the_user(service, users, uow):
    calls = Mock()
    calls.attach_mock(users, "users")
    calls.attach_mock(uow, "uow")

    await service.register(UserCreate(email="ana@example.com", password="s3cret-pass"))

    names = [name for name, _, _ in calls.mock_calls]
    assert names == ["users.get_by_email", "users.create", "uow.commit"]


async def test_register_does_not_commit_a_duplicate(service, users, uow):
    users.create.side_effect = DuplicateEntryError("email")

    with pytest.raises(EmailAlreadyRegisteredError):
        await service.register(UserCreate(email="ana@example.com", password="s3cret-pass"))

    uow.commit.assert_not_awaited()


async def test_register_stores_normalized_email(service, users):
    await service.register(UserCreate(email="Ana@Example.COM", password="s3cret-pass"))

    assert users.create.await_args.kwargs["email"] == "ana@example.com"


async def test_register_never_stores_the_plain_password(service, users):
    await service.register(UserCreate(email="ana@example.com", password="s3cret-pass"))

    assert users.create.await_args.kwargs["hashed_password"] != "s3cret-pass"


async def test_register_rejects_an_already_registered_email(service, users):
    users.get_by_email.return_value = await make_user()

    with pytest.raises(EmailAlreadyRegisteredError):
        await service.register(UserCreate(email="ana@example.com", password="s3cret-pass"))


async def test_register_rejects_an_email_registered_concurrently(service, users):
    # The check found nothing, but another request inserted the email before this one.
    users.create.side_effect = DuplicateEntryError("email")

    with pytest.raises(EmailAlreadyRegisteredError):
        await service.register(UserCreate(email="ana@example.com", password="s3cret-pass"))


async def test_authenticate_returns_token_for_the_user(service, users):
    users.get_by_email.return_value = await make_user(user_id=7)

    token = await service.authenticate("ana@example.com", "s3cret-pass")

    assert decode_access_token(token, CONFIG) == "7"


async def test_authenticate_looks_up_email_case_insensitively(service, users):
    users.get_by_email.return_value = await make_user()

    await service.authenticate("ANA@example.com", "s3cret-pass")

    users.get_by_email.assert_awaited_once_with("ana@example.com")


async def test_authenticate_rejects_wrong_password(service, users):
    users.get_by_email.return_value = await make_user()

    with pytest.raises(InvalidCredentialsError):
        await service.authenticate("ana@example.com", "wrong-pass")


async def test_authenticate_rejects_unknown_email(service):
    with pytest.raises(InvalidCredentialsError):
        await service.authenticate("nobody@example.com", "whatever")


async def test_authenticate_unknown_email_still_checks_a_password(service, monkeypatch):
    # Otherwise "unknown email" answers in ~1 ms and "wrong password" in ~50 ms (argon2):
    # timing the 401 would tell which emails are registered.
    verify = AsyncMock(return_value=False)
    monkeypatch.setattr("app.services.auth_service.verify_password", verify)

    with pytest.raises(InvalidCredentialsError):
        await service.authenticate("nobody@example.com", "whatever")

    verify.assert_awaited_once_with("whatever", DUMMY_PASSWORD_HASH)


async def test_get_user_from_token_returns_the_token_owner(service, users):
    user = await make_user(user_id=7)
    users.get_by_id.return_value = user

    result = await service.get_user_from_token(create_access_token("7", CONFIG))

    assert result is user


async def test_get_user_from_token_rejects_malformed_token(service):
    with pytest.raises(NotAuthenticatedError):
        await service.get_user_from_token("not-a-jwt")


async def test_get_user_from_token_rejects_token_of_deleted_user(service, users):
    users.get_by_id.return_value = None

    with pytest.raises(NotAuthenticatedError):
        await service.get_user_from_token(create_access_token("7", CONFIG))
