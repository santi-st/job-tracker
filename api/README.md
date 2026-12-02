# api — FastAPI

Main API of the tracker: Users, JWT authentication, CRUD for Job Applications (`/applications`) and scheduling of their Interviews (`/applications/{application_id}/interviews`).
Domain terms are defined in [`CONTEXT.md`](../CONTEXT.md).

## Running it

The standard path is Docker Compose, from the repo root:

```bash
cp .env.example .env          # first time only; change the secrets
docker compose up --build
```

- API: http://localhost:8000
- Swagger (OpenAPI): http://localhost:8000/docs. The **Authorize** button uses `/auth/login`: put the email in the *username* field.

Migrations run automatically when the container starts (`entrypoint.sh` → `alembic upgrade head`).

## Environment variables

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | Main database (`postgresql+asyncpg://...`). Built by compose. |
| `TEST_DATABASE_URL` | Database for integration tests (`jobtracker_test`). |
| `JWT_SECRET` | Signs the access tokens. |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | Token lifetime (default 30). |
| `NOTIFIER_URL` | Notifier URL inside the compose network. |
| `INTERNAL_TOKEN` | Secret shared with the notifier (`X-Internal-Token` header). |
| `REMINDER_WINDOW_HOURS` | A reminder goes out once an Interview is this many hours away (default 24). |

## Tests

```bash
docker compose exec api pytest                       # with the stack running
docker compose run --rm api pytest --cov=app --cov-report=term-missing
```

- `tests/unit/`: services with mocked repositories, security, schemas and the notifier client (`httpx.MockTransport`). They don't touch the database.
- `tests/integration/`: repositories and endpoints against a real Postgres. Each test runs inside a transaction that is rolled back at the end.

The `jobtracker_test` database is created by `docker/postgres/10-create-test-db.sh`, **only the first time the volume is initialized**. If the volume already existed, recreate it with `docker compose down -v`.

## Migrations

```bash
docker compose exec api alembic revision --autogenerate -m "description"
docker compose exec api alembic upgrade head
docker compose exec api alembic downgrade -1
```

## Quality

```bash
docker compose exec api ruff check app tests
docker compose exec api radon cc app -s -a -nb
```

## Structure

```
app/
  routers/       Pure HTTP: validates with the schema, calls the service, returns the response
  schemas/       Pydantic input/output contracts (including the Event contract)
  services/      Business logic, domain errors and ports (EventPublisher, UnitOfWork)
  repositories/  Data access with SQLAlchemy
  integrations/  Adapters to external systems: notifier client, BackgroundTasks publisher
  models/        SQLAlchemy models
  core/          Config, database, security, dependency wiring and domain-error-to-HTTP mapping
```

### Who commits

Repositories only `flush` (send the SQL). The service commits once per use case, through the `UnitOfWork` port, so all its writes are saved together or not at all ([ADR 0003](../docs/adr/0003-explicit-commit-in-services.md)). Forgetting the commit loses the changes silently: every new write use case needs a test in `tests/integration/test_unit_of_work.py`, where each request has its own connection.

### How an Event travels

1. `JobApplicationService.create` saves the Job Application, commits and only then calls `publisher.publish(event)`. The service doesn't know how it gets delivered.
2. In the real app, `publisher` is a `BackgroundTasksEventPublisher`: it schedules `NotifierClient.send` as a background task.
3. FastAPI sends the `201` response and **then** runs the task, which does `POST /notify` to the notifier.
4. If the notifier fails, a warning is logged and that's it: the User's operation is not affected ([ADR 0001](../docs/adr/0001-direct-http-api-to-notifier.md)).

## Outside Docker (optional)

You need a reachable Postgres and the environment variables exported:

```bash
python -m venv .venv && source .venv/bin/activate
pip install -r requirements-dev.txt
alembic upgrade head
uvicorn app.main:app --reload
```
