# Importar todos los modelos acá hace que queden registrados en Base.metadata,
# que es lo que leen Alembic y los tests para conocer las tablas.
from app.models.base import Base
from app.models.job_application import ApplicationStatus, JobApplication
from app.models.user import User

__all__ = ["ApplicationStatus", "Base", "JobApplication", "User"]
