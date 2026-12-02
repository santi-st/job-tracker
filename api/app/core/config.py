from functools import lru_cache

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Settings read from environment variables (compose injects them from `.env`)."""

    model_config = SettingsConfigDict(extra="ignore")

    database_url: str
    test_database_url: str | None = None

    jwt_secret: str
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 30

    notifier_url: str
    internal_token: str
    notifier_timeout_seconds: float = 5.0

    # A reminder goes out once an Interview is this close (CONTEXT.md, Reminder).
    reminder_window_hours: int = Field(default=24, gt=0)
    # How often the worker looks for due reminders. A float, so a live check can use
    # a few seconds (0.1) instead of waiting 15 minutes.
    reminder_interval_minutes: float = Field(default=15, gt=0)


@lru_cache
def get_settings() -> Settings:
    # Cached: the environment is read only once. As a FastAPI dependency it
    # can be overridden in tests with `app.dependency_overrides`.
    return Settings()
