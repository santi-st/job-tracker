# Importing every model here registers it in Base.metadata,
# which is what Alembic and the tests read to know the tables.
from app.models.base import Base
from app.models.job_application import ApplicationStatus, JobApplication
from app.models.user import User

__all__ = ["ApplicationStatus", "Base", "JobApplication", "User"]
