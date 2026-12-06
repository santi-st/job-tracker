from datetime import datetime

from pydantic import BaseModel, ConfigDict, EmailStr, Field


class UserCreate(BaseModel):
    # `examples` ends up in the OpenAPI schema: Swagger pre-fills "Try it out" with it.
    model_config = ConfigDict(
        json_schema_extra={
            "examples": [
                {"email": "ana@example.com", "password": "s3cret-pass", "full_name": "Ana"}
            ]
        }
    )

    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    full_name: str | None = Field(default=None, max_length=200)


class UserRead(BaseModel):
    # from_attributes: lets the schema be built from the SQLAlchemy model
    # (FastAPI does it with `response_model`). That way the model is never exposed directly.
    model_config = ConfigDict(from_attributes=True)

    id: int
    email: EmailStr
    full_name: str | None
    created_at: datetime
