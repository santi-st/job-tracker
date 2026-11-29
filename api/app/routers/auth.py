from typing import Annotated

from fastapi import APIRouter, Depends, status
from fastapi.security import OAuth2PasswordRequestForm

from app.core.deps import AuthServiceDep, CurrentUser
from app.models.user import User
from app.schemas.auth import Token
from app.schemas.user import UserCreate, UserRead

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/register", response_model=UserRead, status_code=status.HTTP_201_CREATED)
async def register(data: UserCreate, auth: AuthServiceDep) -> User:
    return await auth.register(data)


@router.post("/login", response_model=Token)
async def login(
    form: Annotated[OAuth2PasswordRequestForm, Depends()], auth: AuthServiceDep
) -> Token:
    # OAuth2 llama "username" al identificador; en este sistema es el email.
    access_token = await auth.authenticate(form.username, form.password)
    return Token(access_token=access_token)


@router.get("/me", response_model=UserRead)
async def me(user: CurrentUser) -> User:
    return user
