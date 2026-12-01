import logging

from fastapi import FastAPI

from app.core.errors import register_exception_handlers
from app.routers import auth, interviews, job_applications

logging.basicConfig(level=logging.INFO, format="%(levelname)s [%(name)s] %(message)s")

app = FastAPI(
    title="Job Tracker API",
    version="0.1.0",
    description="Job search tracker: Users, Job Applications, Interviews and notifier Events.",
)
register_exception_handlers(app)
app.include_router(auth.router)
app.include_router(job_applications.router)
app.include_router(interviews.router)


@app.get("/health", tags=["health"])
async def health() -> dict[str, str]:
    return {"status": "ok"}
