from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Configuración leída de variables de entorno (las inyecta compose desde `.env`)."""

    model_config = SettingsConfigDict(extra="ignore")

    database_url: str
    test_database_url: str | None = None

    jwt_secret: str
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 30

    notifier_url: str
    internal_token: str
    notifier_timeout_seconds: float = 5.0


@lru_cache
def get_settings() -> Settings:
    # Cacheada: se lee el entorno una sola vez. Como dependencia de FastAPI se
    # puede pisar en tests con `app.dependency_overrides`.
    return Settings()
