"""Errores de negocio. Los services los levantan sin saber de HTTP; el mapeo a
códigos de estado vive en app/core/errors.py."""


class DomainError(Exception):
    """Base de todos los errores de negocio."""


class EmailAlreadyRegisteredError(DomainError):
    def __init__(self) -> None:
        super().__init__("Email already registered")


class InvalidCredentialsError(DomainError):
    def __init__(self) -> None:
        super().__init__("Incorrect email or password")


class NotAuthenticatedError(DomainError):
    def __init__(self) -> None:
        super().__init__("Could not validate credentials")


class JobApplicationNotFoundError(DomainError):
    # También se levanta cuando el Proceso existe pero es de otro Usuario:
    # para él, ese Proceso no existe (404 en vez de 403, no se filtra su existencia).
    def __init__(self, application_id: int) -> None:
        super().__init__(f"Job application {application_id} not found")
