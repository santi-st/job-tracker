from datetime import datetime
from enum import StrEnum

from sqlalchemy import DateTime, Enum, ForeignKey, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base
from app.models.job_application import JobApplication


class InterviewStatus(StrEnum):
    """Status of an Interview (see CONTEXT.md). Closed set."""

    SCHEDULED = "scheduled"
    COMPLETED = "completed"
    CANCELLED = "cancelled"


class Interview(Base):
    __tablename__ = "interviews"

    id: Mapped[int] = mapped_column(primary_key=True)
    application_id: Mapped[int] = mapped_column(
        ForeignKey("job_applications.id", ondelete="CASCADE"), index=True
    )
    scheduled_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    status: Mapped[InterviewStatus] = mapped_column(
        Enum(
            InterviewStatus,
            name="interview_status",
            values_callable=lambda enum: [member.value for member in enum],
        ),
        default=InterviewStatus.SCHEDULED,
    )
    # The scheduled_at the reminder was sent for (NULL: never). Rescheduling makes them
    # differ again, so the new date gets its own reminder without resetting anything.
    reminded_for: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    application: Mapped["JobApplication"] = relationship(back_populates="interviews")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )
