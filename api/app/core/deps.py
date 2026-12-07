"""Dependency wiring: this is where each service is built with its collaborators.

It's the only place that knows the concrete implementations (repositories,
notifier client); routers and services receive what they need already built.
"""

from typing import Annotated

from fastapi import Depends
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import Settings, get_settings
from app.core.database import get_session
from app.core.security import TokenConfig
from app.integrations.clock import SystemClock
from app.integrations.notifier_client import NotifierClient
from app.models.user import User
from app.repositories.interview_repository import InterviewRepository
from app.repositories.job_application_repository import JobApplicationRepository
from app.repositories.note_repository import NoteRepository
from app.repositories.outbox_repository import OutboxRepository
from app.repositories.user_repository import UserRepository
from app.services.auth_service import AuthService
from app.services.exceptions import NotAuthenticatedError
from app.services.interview_service import InterviewService
from app.services.job_application_service import JobApplicationService
from app.services.note_service import NoteService
from app.services.ports import Clock, EventPublisher

SessionDep = Annotated[AsyncSession, Depends(get_session)]
SettingsDep = Annotated[Settings, Depends(get_settings)]

# tokenUrl tells Swagger where the login is, for the "Authorize" button.
# auto_error=False: without a token it returns None instead of raising its own
# HTTPException, so a missing token and an invalid one end up as the same domain error.
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/auth/login", auto_error=False)


def get_auth_service(session: SessionDep, settings: SettingsDep) -> AuthService:
    token_config = TokenConfig(
        secret=settings.jwt_secret,
        algorithm=settings.jwt_algorithm,
        expire_minutes=settings.access_token_expire_minutes,
    )
    # The session is both the repository's connection and the service's UnitOfWork: it has
    # to be the SAME one, or the commit wouldn't include what the repository wrote.
    return AuthService(UserRepository(session), session, token_config)


AuthServiceDep = Annotated[AuthService, Depends(get_auth_service)]


def get_notifier_client(settings: SettingsDep) -> NotifierClient:
    return NotifierClient(
        base_url=settings.notifier_url,
        internal_token=settings.internal_token,
        timeout_seconds=settings.notifier_timeout_seconds,
    )


def get_event_publisher(session: SessionDep) -> EventPublisher:
    # The outbox, on the request's session: FastAPI gives every dependency of one request
    # the same SessionDep, so the service's commit also writes the Event (ADR 0005).
    return OutboxRepository(session)


def get_clock() -> Clock:
    return SystemClock()


def get_job_application_service(
    session: SessionDep,
    publisher: Annotated[EventPublisher, Depends(get_event_publisher)],
    clock: Annotated[Clock, Depends(get_clock)],
) -> JobApplicationService:
    return JobApplicationService(
        JobApplicationRepository(session), InterviewRepository(session), session, publisher, clock
    )


JobApplicationServiceDep = Annotated[JobApplicationService, Depends(get_job_application_service)]


def get_interview_service(
    session: SessionDep,
    publisher: Annotated[EventPublisher, Depends(get_event_publisher)],
) -> InterviewService:
    # Both repositories and the UnitOfWork share the session: that's what makes a single
    # commit cover the Interview and the Job Application.
    return InterviewService(
        InterviewRepository(session), JobApplicationRepository(session), session, publisher
    )


InterviewServiceDep = Annotated[InterviewService, Depends(get_interview_service)]


def get_note_service(session: SessionDep) -> NoteService:
    # No publisher: a Note is private and announces nothing.
    return NoteService(NoteRepository(session), JobApplicationRepository(session), session)


NoteServiceDep = Annotated[NoteService, Depends(get_note_service)]


async def get_current_user(
    token: Annotated[str | None, Depends(oauth2_scheme)], auth: AuthServiceDep
) -> User:
    if token is None:
        raise NotAuthenticatedError()
    return await auth.get_user_from_token(token)


CurrentUser = Annotated[User, Depends(get_current_user)]
