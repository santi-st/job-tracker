"""Business errors. Services raise them without knowing about HTTP; the mapping to
status codes lives in app/core/errors.py."""


class DomainError(Exception):
    """Base of every business error."""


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
    # Also raised when the Job Application exists but belongs to another User:
    # for them, it doesn't exist (404 instead of 403, so its existence isn't leaked).
    def __init__(self, application_id: int) -> None:
        super().__init__(f"Job application {application_id} not found")


class ApplicationClosedError(DomainError):
    def __init__(self, status: str) -> None:
        super().__init__(f"Cannot schedule an interview: the job application is {status}")


class InterviewNotFoundError(DomainError):
    # Same as JobApplicationNotFoundError: someone else's Interview doesn't exist for you.
    def __init__(self, interview_id: int) -> None:
        super().__init__(f"Interview {interview_id} not found")


class NoteNotFoundError(DomainError):
    # Same as JobApplicationNotFoundError: someone else's Note doesn't exist for you.
    def __init__(self, note_id: int) -> None:
        super().__init__(f"Note {note_id} not found")


class InterviewNotScheduledError(DomainError):
    def __init__(self, status: str) -> None:
        super().__init__(f"Cannot reschedule an interview that is {status}")


class InvalidStatusTransitionError(DomainError):
    def __init__(self, current: str, new: str) -> None:
        super().__init__(f"Cannot change status from {current} to {new}")
