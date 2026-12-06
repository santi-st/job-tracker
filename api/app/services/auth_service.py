from app.core.security import (
    DUMMY_PASSWORD_HASH,
    InvalidTokenError,
    TokenConfig,
    create_access_token,
    decode_access_token,
    hash_password,
    verify_password,
)
from app.models.user import User
from app.repositories.exceptions import DuplicateEntryError
from app.repositories.user_repository import UserRepository
from app.schemas.user import UserCreate
from app.services.exceptions import (
    EmailAlreadyRegisteredError,
    InvalidCredentialsError,
    NotAuthenticatedError,
)
from app.services.ports import UnitOfWork


def normalize_email(email: str) -> str:
    """Business rule: the email identifies the User regardless of case."""
    return email.strip().lower()


class AuthService:
    def __init__(self, users: UserRepository, uow: UnitOfWork, token_config: TokenConfig) -> None:
        self._users = users
        self._uow = uow
        self._token_config = token_config

    async def register(self, data: UserCreate) -> User:
        email = normalize_email(data.email)
        # Fast path: catches almost every duplicate before paying for the password hash.
        if await self._users.get_by_email(email) is not None:
            raise EmailAlreadyRegisteredError()
        try:
            user = await self._users.create(
                email=email,
                hashed_password=await hash_password(data.password),
                full_name=data.full_name,
            )
        except DuplicateEntryError as exc:
            # Race: another request registered the same email between the check above
            # and the INSERT. The unique index is the real guarantee; the check is an optimization.
            raise EmailAlreadyRegisteredError() from exc
        await self._uow.commit()
        return user

    async def authenticate(self, email: str, password: str) -> str:
        """Validates credentials and returns an access token."""
        user = await self._users.get_by_email(normalize_email(email))
        # Pay for a password check even when the email doesn't exist. Without it, an unknown
        # email answers almost instantly and a known one takes the time of argon2: the same
        # 401, but its timing would reveal which emails are registered. (Django's
        # ModelBackend does the same.)
        hashed = user.hashed_password if user is not None else DUMMY_PASSWORD_HASH
        password_ok = await verify_password(password, hashed)
        if user is None or not password_ok:
            raise InvalidCredentialsError()
        return create_access_token(str(user.id), self._token_config)

    async def get_user_from_token(self, token: str) -> User:
        try:
            user_id = int(decode_access_token(token, self._token_config))
        except (InvalidTokenError, ValueError) as exc:
            raise NotAuthenticatedError() from exc
        user = await self._users.get_by_id(user_id)
        if user is None:
            raise NotAuthenticatedError()
        return user
