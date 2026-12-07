# FastAPI vs Django REST Framework, through this API

A comparison grounded in this codebase: for each concern, how this API solves it with FastAPI, how it would look in DRF, and what each choice costs. It's written from the point of view of someone who knows DRF well and is learning FastAPI.

The short version: **DRF is a framework of conventions; FastAPI is a toolkit of mechanisms.** DRF gives you a place for everything (serializer, viewset, permission class, throttle class) and fills most of them for you. FastAPI gives you a few sharp tools — type hints, Pydantic, `Depends` — and the structure is yours to decide. In this project that structure is the layered one in [CLAUDE.md](../../CLAUDE.md): routers → services → repositories.

## At a glance

| Concern | DRF | This API (FastAPI) |
|---|---|---|
| Input validation | `Serializer.is_valid()` | Pydantic schema as a parameter type ([schemas/](../app/schemas/)) |
| Output shape | `Serializer.data` | `response_model=` + `from_attributes` |
| Endpoint | `APIView` / `ViewSet` + `Router` | A function per operation ([routers/](../app/routers/)) |
| Wiring collaborators | Class attributes, `get_queryset()`, `get_serializer_context()` | `Depends` graph ([core/deps.py](../app/core/deps.py)) |
| Authentication | `DEFAULT_AUTHENTICATION_CLASSES` | `CurrentUser` dependency (JWT) |
| Object permissions | `has_object_permission()` / filtered `get_queryset()` | Ownership in the repository query (`get_for_owner`) |
| Error format | `EXCEPTION_HANDLER` + `APIException.default_code` | Exception handlers + `HTTP_ERRORS` table ([core/errors.py](../app/core/errors.py)) |
| Rate limiting | `throttle_classes` | Not built in; not done here |
| OpenAPI | `drf-spectacular` (third party) | Built in, from type hints |
| Transactions | `ATOMIC_REQUESTS` / `transaction.atomic` | Explicit commit in the service ([ADR 0003](../../docs/adr/0003-explicit-commit-in-services.md)) |
| Async | Mostly sync (Django ORM async is partial) | Async end to end ([ADR 0002](../../docs/adr/0002-sqlalchemy-async.md)) |
| ORM + migrations | Django ORM + `makemigrations` | SQLAlchemy 2 + Alembic |
| Post-response work | Celery | A transactional outbox and a polling worker ([ADR 0005](../../docs/adr/0005-transactional-outbox.md)) |
| Admin | `django.contrib.admin` | None |

## 1. Validation and serialization: one serializer vs. separate schemas

In DRF a `ModelSerializer` does three jobs: validates input, saves to the database (`create()`/`update()`), and renders output. It's very little code for CRUD, and that's exactly the trap the layered structure here avoids: business rules end up in `validate_status()` or in `save()`, next to field parsing and ORM calls.

Here the three jobs are in three places:

- **Validation** — Pydantic schemas: `JobApplicationCreate`, `InterviewCreate`… Shape only: types, lengths, URL format, a time zone on `scheduled_at`.
- **Business rules** — services: "a closed Job Application never reopens" lives in `application_status.py`, not in a schema.
- **Output** — `*Read` schemas built from the model with `from_attributes`. The SQLAlchemy model is never returned directly, the same idea as never returning a model instance from a DRF view.

Two Pydantic details that have no clean DRF equivalent:

- **PATCH semantics** with `model_dump(exclude_unset=True)` and the `not_sent()` default ([schemas/patch.py](../app/schemas/patch.py)). DRF has `partial=True`, but "the field wasn't sent" vs. "it was sent as null" is easier to get wrong there.
- **Types are the contract.** `AwareDatetime` rejects a date without a time zone before any of our code runs. In DRF that's a custom field or a `validate_scheduled_at`.

**Cost:** more files for the same CRUD. A `JobApplication` has a Create, an Update, a Filters and a Read schema; a `ModelSerializer` would be one class.

## 2. Endpoints: viewsets vs. one function per operation

DRF's `ModelViewSet` + `DefaultRouter` gives you list/create/retrieve/update/destroy from a queryset and a serializer. Here every operation is written by hand, and each one is three lines: receive, call the service, return.

What you lose: the generated CRUD. What you gain: each endpoint says exactly what it receives and what it can answer, visible in the signature — no `get_serializer_class()` switching on `self.action`, no hunting through mixins to find which method handles a PATCH.

The nested route `/applications/{application_id}/interviews` is just a prefix here. In DRF it's `drf-nested-routers` or a custom `get_queryset()` reading `self.kwargs`.

## 3. Dependency injection: `Depends` vs. class attributes

This is the biggest conceptual difference. In DRF, collaborators are found through the class: `permission_classes`, `authentication_classes`, `get_queryset()`, `self.request.user`. In FastAPI, every endpoint **declares** what it needs, and FastAPI builds it per request:

```python
async def get_application(application_id: PathId, user: CurrentUser, service: JobApplicationServiceDep): ...
```

`CurrentUser` depends on the token and on `AuthService`; `JobApplicationServiceDep` depends on the session, the event publisher and the clock. [core/deps.py](../app/core/deps.py) is the only file that knows the concrete classes — it's the composition root.

Why it matters in practice:

- **Testing.** Integration tests swap the session and the event publisher with `app.dependency_overrides` ([tests/integration/conftest.py](../tests/integration/conftest.py)). No `mock.patch` on import paths, which in Django breaks as soon as someone moves an import.
- **One session per request, shared.** The repositories and the `UnitOfWork` receive the *same* session because FastAPI caches a dependency within a request. In Django that's implicit: there's one connection per thread.

**Cost:** the wiring is code you write and maintain. Django never makes you think about where `request.user` comes from.

## 4. Authentication and permissions

**Authentication.** DRF: `SessionAuthentication` / `TokenAuthentication` / simplejwt, configured globally. Here: `OAuth2PasswordBearer` only extracts the token; `AuthService.get_user_from_token` validates it. A missing token and an invalid one are the same `not_authenticated` error (`auto_error=False` in `deps.py`): for the client both mean "log in again".

**Object permissions.** DRF has two common ways:

1. `has_object_permission()` → answers **403** for someone else's object, which reveals it exists.
2. Filter `get_queryset()` by `request.user` → answers **404**.

This API does the second, one layer down: the repository's queries take the owner (`get_for_owner(application_id, owner_id)`), so another User's Job Application simply isn't found. There is no "load, then check" step to forget. The docs say so explicitly on each endpoint: 404, not 403.

There are no roles or admin users, so there's no equivalent of `IsAdminUser` or `DjangoModelPermissions`. If they were needed, the natural FastAPI shape is another dependency (`AdminUser = Annotated[User, Depends(require_admin)]`), not a class attribute.

**Login timing.** Django's `ModelBackend.authenticate` hashes the password even when the user doesn't exist, so the response time doesn't reveal which emails are registered. FastAPI gives you nothing here; `AuthService.authenticate` does the same thing with `DUMMY_PASSWORD_HASH` (43.9 ms in both cases, instead of 45 ms vs. 0 ms).

**Deliberately not done** (as in a default Django setup):

- **Registration reveals existing emails** with a 409. Closing that needs email confirmation ("if the account doesn't exist, we sent you a link"), which is out of scope.
- **No rate limiting or lockout.** The timing fix stops anyone from finding out which emails exist; it doesn't stop password guessing. DRF has `throttle_classes` built in (`django-axes` for lockout); FastAPI has nothing built in. The usual answer is a Redis-backed limiter, as a dependency or a middleware.

## 5. Errors

DRF's model: `APIException` subclasses carry `status_code` and `default_code`, and a single `EXCEPTION_HANDLER` setting can reshape every error. The default body is `{"detail": "..."}`, or `{"field": ["msg"]}` for validation errors.

This API ends up in the same place by a different route:

- **Services raise our own `DomainError`s, which know nothing about HTTP.** In DRF, business code usually raises `ValidationError` or `PermissionDenied` — classes from the web framework. That works until the same rule runs from a management command or a Celery task, where an HTTP exception makes no sense. Here, the worker reuses the same services.
- **[core/errors.py](../app/core/errors.py) maps each error to a status and a stable `code`.** This is the equivalent of `default_code`, but kept in the HTTP layer instead of on the exception.
- **Four handlers, one body: `{"code", "detail"}`.** Domain errors, Starlette's 404/405, validation (422, with `errors`) and unhandled exceptions (500). FastAPI's defaults mix formats: `detail` is a string in some errors and a list in others, and an unhandled error answers in plain text. DRF is more consistent out of the box.
- **FastAPI's default 422 echoes the input**, password included. The custom handler keeps only `loc`, `msg` and `type`. DRF's validation errors never echoed the input; this is a FastAPI-specific trap.

## 6. OpenAPI

DRF has a basic schema generator; in practice you use `drf-spectacular`, plus `@extend_schema` wherever introspection can't guess. FastAPI generates OpenAPI from the type hints with no extra package: parameters, bodies and response models are right from day one.

What neither can guess is **which errors the business logic raises**. Here they're declared with `error_responses(JobApplicationNotFoundError, …)` ([routers/responses.py](../app/routers/responses.py)), which reads status and code from the same `HTTP_ERRORS` table the handler answers with. So the documentation can't drift from the behavior, and [tests/unit/test_openapi.py](../tests/unit/test_openapi.py) checks it.

## 7. Async

Django can run async views, but the ORM's async support is partial (many calls still go through `sync_to_async`) and DRF itself is synchronous. FastAPI is async-first. Here, with `asyncpg` and SQLAlchemy's async session, the whole request path is async.

What that costs, all visible in this code:

- **No lazy loading.** Touching `application.interviews` outside a query fails instead of quietly running SQL. Related data is fetched on purpose: the next Interview of every listed Job Application comes from a single repository query (`next_by_application`). In Django, `application.interviews.all()` just works, and a loop over it is a silent N+1.
- **CPU-bound work blocks everything.** Argon2 runs in `asyncio.to_thread`, otherwise one login stalls every other request ([core/security.py](../app/core/security.py)). Django's sync workers don't share an event loop, so this trap doesn't exist there.
- **Not needed for this load.** It's here to learn the model and to compare it with Node's event loop ([ADR 0002](../../docs/adr/0002-sqlalchemy-async.md)).

## 8. Data: ORM, migrations, transactions

- **Migrations.** `makemigrations` reads the models and writes the migration. Alembic's `--autogenerate` does something similar, but it's a starting point you review: it misses some changes (constraint names, enum values, server defaults).
- **Transactions.** Django's `ATOMIC_REQUESTS` wraps every request in a transaction. Here the service commits once per use case through the `UnitOfWork` port ([ADR 0003](../../docs/adr/0003-explicit-commit-in-services.md)). It's more explicit: the service decides what goes into the transaction, including its Events, which are rows in an outbox table written before the commit ([ADR 0005](../../docs/adr/0005-transactional-outbox.md)). Django's usual answer, `transaction.on_commit(task.delay)`, avoids announcing a rolled-back change but still loses the Event if the broker is down at that moment.
- **Locks.** `select_for_update()` ↔ `.with_for_update()` (`get_for_owner_for_update` in the repository). Same idea, same pitfalls.

## 9. Background work

`BackgroundTasks` runs a function after the response, in the same process. This API used it to notify the notifier ([ADR 0001](../../docs/adr/0001-direct-http-api-to-notifier.md)) until it showed its limit: it isn't a queue. There are no retries, and the work is lost if the process restarts. It's fine for work you can afford to lose (warming a cache, a best-effort log).

In Django the reflex would be Celery. Here, Events are rows in an outbox table, written in the same transaction as the change, and a worker built from the same image delivers them with retries and backoff ([ADR 0005](../../docs/adr/0005-transactional-outbox.md)). Reminders, which no request triggers, are queued by that same worker on a timer ([ADR 0004](../../docs/adr/0004-reminders-worker-at-least-once.md)). Postgres is the queue: no broker, at-least-once delivery, and a stable `event_id` for dedupe.

## 10. What FastAPI doesn't have

The Django ecosystem gives you, for free: an admin, user/group/permission models, password reset flows, pagination classes, `django-filter`, throttling, sessions, CSRF. This API wrote the small subset it needs — a `User` model, JWT, `limit`/`offset` in `JobApplicationFilters` — and skips the rest. For a larger product, those batteries are weeks of work that FastAPI doesn't save you.

## When I'd pick each

- **DRF:** a CRUD-heavy product with a back office. The admin, auth and ecosystem are worth more than the explicitness, and the team already knows the conventions.
- **FastAPI:** a service with a clear contract (an internal API, a microservice, ML serving), I/O-bound work that benefits from async, or a codebase where the layering is a deliberate choice rather than something to fight the framework for.
- **Either way:** the layering in this project (business rules out of views and serializers, ownership in queries, errors independent of HTTP) works in both. FastAPI doesn't force it — it just doesn't get in the way.
