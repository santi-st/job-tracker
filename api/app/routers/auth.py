from typing import Annotated

from fastapi import APIRouter, Depends, status
from fastapi.security import OAuth2PasswordRequestForm

from app.core.deps import AuthServiceDep, CurrentUser
from app.models.user import User
from app.routers.responses import VALIDATION_ERROR, error_responses
from app.schemas.auth import Token
from app.schemas.user import UserCreate, UserRead
from app.services.exceptions import (
    EmailAlreadyRegisteredError,
    InvalidCredentialsError,
    NotAuthenticatedError,
)

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post(
    "/register",
    response_model=UserRead,
    status_code=status.HTTP_201_CREATED,
    responses={**error_responses(EmailAlreadyRegisteredError), **VALIDATION_ERROR},
)
async def register(data: UserCreate, auth: AuthServiceDep) -> User:
    """Create a User. The email is case-insensitive: `Ana@x.com` and `ana@x.com` are the
    same account."""
    return await auth.register(data)


@router.post(
    "/login",
    response_model=Token,
    responses={**error_responses(InvalidCredentialsError), **VALIDATION_ERROR},
)
async def login(
    form: Annotated[OAuth2PasswordRequestForm, Depends()], auth: AuthServiceDep
) -> Token:
    """Exchange email and password for an access token (OAuth2 password flow, form data).

    The email goes in `username`, as OAuth2 names it. A wrong password and an unknown email
    get the same answer, in the same time: the response never reveals which emails exist.
    """
    access_token = await auth.authenticate(form.username, form.password)
    return Token(access_token=access_token)


@router.get("/me", response_model=UserRead, responses=error_responses(NotAuthenticatedError))
async def me(user: CurrentUser) -> User:
    """The User the token belongs to."""
    return user
