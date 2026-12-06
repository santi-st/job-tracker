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
| `REMINDER_WINDOW_HOURS` | A reminder goes out once an Interview is this many hours away (default 24). Worker only. |
| `REMINDER_INTERVAL_MINUTES` | How often the worker looks for due reminders (default 15). Worker only. |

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
docker compose exec api alembic current                  # where the database is now
docker compose exec api alembic downgrade 0002           # back to a NAMED revision
```

Downgrade to a revision by name, after checking `alembic current`, never with `-1`. A relative step depends on where the database happens to be, and a `downgrade` drops whatever the undone migrations created, data included: this once emptied the dev database. Try a new migration on a throwaway database first, upgrading and downgrading it with data in it. The integration tests can't catch a broken migration: they build the schema with `create_all`.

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
  main.py        The API (uvicorn)
  worker.py      The reminders worker (python -m app.worker)
```

### Who commits

Repositories only `flush` (send the SQL). The service commits once per use case, through the `UnitOfWork` port, so all its writes are saved together or not at all ([ADR 0003](../docs/adr/0003-explicit-commit-in-services.md)). Forgetting the commit loses the changes silently: every new write use case needs a test in `tests/integration/test_unit_of_work.py`, where each request has its own connection.

### How an Event travels

1. `JobApplicationService.create` saves the Job Application, commits and only then calls `publisher.publish(event)`. The service doesn't know how it gets delivered.
2. In the real app, `publisher` is a `BackgroundTasksEventPublisher`: it schedules `NotifierClient.send` as a background task.
3. FastAPI sends the `201` response and **then** runs the task, which does `POST /notify` to the notifier.
4. If the notifier fails, a warning is logged and that's it: the User's operation is not affected ([ADR 0001](../docs/adr/0001-direct-http-api-to-notifier.md)).

## Errors

Every error has the same body. Clients branch on `code`, which is stable; `detail` is for humans and may change.

```json
{ "code": "invalid_status_transition", "detail": "Cannot change status from applied to offer" }
```

A 422 adds `errors`, one entry per field (`loc`, `msg`, `type`), and never echoes what was sent. The status and code of each domain error live in one table, `HTTP_ERRORS` in `app/core/errors.py`. The OpenAPI document at `/docs` is built from that same table, so each endpoint lists the codes it can return. A new `DomainError` without an entry there fails `tests/unit/test_errors.py`.

How this compares with DRF (serializers, permissions, errors, OpenAPI, async): [docs/fastapi-vs-drf.md](docs/fastapi-vs-drf.md).

## Reminders worker

Reminders don't come from a request: the `worker` service in compose runs `python -m app.worker` (`app/worker.py`), built from this same image. Every `REMINDER_INTERVAL_MINUTES` it runs one round of `ReminderService.send_due_reminders()`:

1. It lists the `scheduled` Interviews less than `REMINDER_WINDOW_HOURS` away that weren't notified yet, skipping Job Applications in a final Status.
2. It sends each reminder with `NotifierClient.send` and **waits** for the answer (no BackgroundTasks here).
3. Only a delivered one is marked `notified`, with one commit per Interview. A failed one is still due, and the next round tries it again.

Sending before marking means a crash in between sends the same reminder twice; it carries the same `event_id`, and the notifier drops the repeat ([ADR 0004](../docs/adr/0004-reminders-worker-at-least-once.md)).

- `docker compose logs -f worker` shows one line per round (`Reminder round: 1 sent, 0 failed`).
- It doesn't run migrations: it waits for the API to be healthy, and the API only answers once `entrypoint.sh` migrated.
- `watchfiles` restarts it when a `.py` file changes. `docker compose stop worker` stops it right away: a stop ends the wait between rounds, but never cuts a round short.
- It assumes a **single** worker. Two would send some reminders twice (only the in-memory dedupe in the notifier would stop them).

## Outside Docker (optional)

You need a reachable Postgres and the environment variables exported:

```bash
python -m venv .venv && source .venv/bin/activate
pip install -r requirements-dev.txt
alembic upgrade head
uvicorn app.main:app --reload
```
