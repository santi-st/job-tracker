from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, Text, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base
from app.models.job_application import JobApplication


class Note(Base):
    """What the User records about a conversation within a Job Application (CONTEXT.md)."""

    __tablename__ = "notes"

    id: Mapped[int] = mapped_column(primary_key=True)
    # Deleting the Job Application deletes its Notes in Postgres (ON DELETE CASCADE).
    # JobApplication has no `notes` relationship: nothing needs to load them from there,
    # and without one SQLAlchemy leaves the delete to the database.
    application_id: Mapped[int] = mapped_column(
        ForeignKey("job_applications.id", ondelete="CASCADE"), index=True
    )
    # Text, not String(n): the length limit is a rule of the API (schemas/note.py), and
    # changing it shouldn't need a migration.
    body: Mapped[str] = mapped_column(Text)
    # Only used to join to the Owner, like Interview.application.
    application: Mapped["JobApplication"] = relationship()
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )
