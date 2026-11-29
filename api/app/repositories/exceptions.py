"""Persistence errors.

Repositories translate driver errors (SQLAlchemy/asyncpg) into these, so services can
react to them without importing anything from the database layer. They are NOT
DomainErrors: deciding what they mean for the business is the service's job.
"""

from sqlalchemy.exc import IntegrityError

# SQLSTATE codes are part of the SQL standard; Postgres uses 23505 for unique_violation.
# Checking the code (instead of the message text) doesn't depend on the driver or language.
_UNIQUE_VIOLATION = "23505"


class DuplicateEntryError(Exception):
    """A unique constraint rejected the write: that value is already stored."""


def is_unique_violation(exc: IntegrityError) -> bool:
    return getattr(exc.orig, "sqlstate", None) == _UNIQUE_VIOLATION
