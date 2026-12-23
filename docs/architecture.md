# Architecture

What the system is made of, how the parts talk to each other, and **why each part is there**. The detailed trade-offs live in the ADRs ([docs/adr/](adr/)); the domain terms (Job Application, Interview, Reminder, Event…) are defined in [CONTEXT.md](../CONTEXT.md).

State as of stage 5 (transactional outbox, [ADR 0005](adr/0005-transactional-outbox.md)).

## 1. The big picture (containers)

```mermaid
flowchart LR
    user(["User<br/>(browser, Swagger, curl)"])

    subgraph compose["docker compose (one network)"]
        direction LR
        frontend["<b>frontend</b><br/>Next.js (App Router)<br/>:3001"]
        api["<b>api</b><br/>FastAPI + uvicorn<br/>:8000"]
        worker["<b>worker</b><br/>python -m app.worker<br/>(same image as api)"]
        notifier["<b>notifier</b><br/>Node + Express (TS)<br/>:3000"]
        db[("<b>db</b><br/>PostgreSQL 17<br/>jobtracker + jobtracker_test")]
    end

    user -- "HTTP (pages)" --> frontend
    frontend -- "HTTP + JWT<br/>(server side, API_URL)" --> api
    user -- "HTTP + JWT<br/>/auth, /applications, …/interviews, …/notes" --> api
    api -- "SQL (asyncpg)<br/>change + its Event<br/>in one commit" --> db
    worker -- "SQL (asyncpg)<br/>outbox every 5 s<br/>reminders every 15 min" --> db
    worker -- "POST /notify<br/>X-Internal-Token<br/>(awaits the result)" --> notifier
    notifier -. "log line<br/>(the 'sent' Notification)" .-> logs[/"stdout (JSON logs)"/]
```

| Container | What it does | Why it exists |
|---|---|---|
| **frontend** | The web interface (Next.js): sign in, register, sign out, and the full management of Job Applications, their Interviews and their Notes. Its server calls the API over the compose network and keeps the JWT in an httpOnly cookie. | The browser never holds the JWT in JavaScript, and the API needs no CORS. Frontend practice ground; see [frontend/README.md](../frontend/README.md). |
| **api** | The main API: auth (JWT), Job Applications, Interviews, Notes. Runs the migrations on startup (`entrypoint.sh`). | It's the system of record and the FastAPI practice ground. All business rules live here. |
| **worker** | Two loops in one process: the **outbox relay** (every `OUTBOX_INTERVAL_SECONDS`) delivers the Events the API saved; the **reminders** (every `REMINDER_INTERVAL_MINUTES`) queue a Reminder for each Interview less than `REMINDER_WINDOW_HOURS` away. | Nothing that has to survive a restart or wait for a timer can live in a request. Same code and image as the API (it reuses repositories, services and the notifier client), different process. See [ADR 0004](adr/0004-reminders-worker-at-least-once.md) and [ADR 0005](adr/0005-transactional-outbox.md). |
| **notifier** | Receives Events, turns them into a Notification (subject + body), drops duplicates, and "sends" it (a log line for now). | Separate on purpose: it's the Node learning zone, and it gives a real case for discussing service-to-service communication. |
| **db** | PostgreSQL, with a second database (`jobtracker_test`) created by `docker/postgres/10-create-test-db.sh` for the integration tests. | Real Postgres in dev and tests, never SQLite: what's tested is what runs. Only reachable inside the compose network. |

### Why compose is the way to run everything

- **One command** (`docker compose up --build`) brings up the four containers in the right order: `db` healthy → `api` (migrates, then answers `/health`) healthy → `worker`. The ordering lives in `depends_on` + healthchecks, not in sleep loops.
- **Only the `api` runs migrations.** If the worker ran `alembic upgrade` too, the two would race; instead the worker waits for the API to be healthy, which implies migrated.
- **Bind mounts + reload** (`uvicorn --reload`, `watchfiles`, `nodemon` with polling) so editing code on Windows restarts the right process without rebuilding images.
- **`init: true` (tini as PID 1)** on worker and notifier: signals (`docker compose stop`) reach the real process, which then shuts down gracefully.
- **Config from `.env`**, never hardcoded. The API's environment block is defined once (`&api-env`) and reused by the worker, so the two can't drift.

## 2. Inside the API: layers

```mermaid
flowchart TB
    http(["HTTP request"]) --> routers

    subgraph app["api/app"]
        routers["<b>routers/</b><br/>auth · job_applications · interviews · notes<br/><i>pure HTTP</i>"]
        schemas["<b>schemas/</b><br/>Pydantic in/out contracts<br/>+ Event contracts"]
        deps["<b>core/deps.py</b><br/>wiring (Depends):<br/>builds each service"]
        services["<b>services/</b><br/>auth · job_application · interview · note · reminder · outbox_relay<br/>status rules (application_status, interview_status)"]
        ports["<b>services/ports.py</b><br/>UnitOfWork · EventPublisher<br/>EventSender · Clock"]
        repos["<b>repositories/</b><br/>user · job_application · interview · note · outbox<br/><i>queries, flush only</i>"]
        models["<b>models/</b><br/>SQLAlchemy: User, JobApplication,<br/>Interview, Note, OutboxEvent"]
        integrations["<b>integrations/</b><br/>NotifierClient (httpx)<br/>SystemClock"]
        core["<b>core/</b><br/>config · database · security (JWT)<br/>errors · logging"]
    end

    routers -- "validate with" --> schemas
    routers -- "get service via" --> deps
    routers -- "call" --> services
    deps -. "builds with concrete" .-> repos
    deps -. "builds with concrete" .-> integrations
    services -- "depend on" --> ports
    services -- "ask for data" --> repos
    integrations -. "implement" .-> ports
    repos --> models
    models --> pg[("Postgres")]
    integrations --> notifier(["notifier"])
```

The rule from `CLAUDE.md`, made concrete:

| Question | Layer | Example in the code |
|---|---|---|
| "What happened in the HTTP?" | `routers/` | Parse path/query params, pick the status code, return the response schema. No `if` about business. |
| "What does this mean for the business?" | `services/` | `InterviewService` moves an `applied` Job Application to `interviewing` when an Interview is scheduled; `application_status.py` holds the allowed Status transitions. |
| "How do I store/query it?" | `repositories/` | `InterviewRepository.list_due_reminders(...)`, `get_for_owner_for_update(...)` (row lock). |

### Why each piece is there

- **`schemas/` separate from `models/`.** The SQLAlchemy model is persistence; the schema is the public contract. Keeping them apart means a column can be added or renamed without silently changing the API, and fields like `hashed_password` can never leak. `schemas/events.py` is a second contract: the one with the notifier (mirrored in zod on the other side).
- **`services/` don't know HTTP or SQL.** They raise domain exceptions (`services/exceptions.py`) that `core/errors.py` maps to an HTTP status and a stable `code`, and they ask repositories for data instead of building queries. That's what makes them unit-testable with mocked repositories (fast, no database).
- **`repositories/` only `flush`, services `commit`.** One commit per use case, decided by the service, so it can write through several repositories atomically — including the outbox: a service publishes its Event *before* committing, so the change and the Event are saved together or not at all. See [ADR 0003](adr/0003-explicit-commit-in-services.md) and [ADR 0005](adr/0005-transactional-outbox.md).
- **One error body: `{"code", "detail"}`.** `core/errors.py` has four handlers (domain errors, Starlette's 404/405, validation 422 with `errors`, unhandled 500) so a client never has to guess the shape. The `HTTP_ERRORS` table is also what `routers/responses.py` reads to document each endpoint's errors in OpenAPI, so the docs can't drift from the behavior. More in [api/docs/fastapi-vs-drf.md](../api/docs/fastapi-vs-drf.md).
- **`ports.py` (hexagonal, lite).** Services depend on small `Protocol`s, not on httpx or FastAPI:
  - `UnitOfWork` — fulfilled directly by `AsyncSession` (it already has `commit()`), no adapter needed.
  - `EventPublisher` — "this Event must go out once I commit". Fulfilled by `OutboxRepository`, which only adds a row to the session. Used by every use case that announces something, Reminders included.
  - `EventSender` — sends right now and says whether it was delivered. Used only by the outbox relay, which marks what was delivered.
  - `Clock` — so "now" is injectable and the time-based rules (next interview, reminder window, retry backoff) are testable.

  Two ports for "an Event" isn't duplication: one records the intent inside a transaction, the other does the delivery.
- **`integrations/`** are the adapters to the outside: `NotifierClient` (httpx, never raises, returns `bool`) and `SystemClock`. The outbox adapter is a repository, because it writes to Postgres.
- **`core/deps.py` is the only place that knows the concrete classes.** It builds each service per request with FastAPI's `Depends`. Important detail: the *same* `AsyncSession` is passed as the repositories' connection and as the service's `UnitOfWork`, or the commit wouldn't cover what the repositories wrote.
- **Async SQLAlchemy + asyncpg.** Not because the load needs it, but to learn FastAPI's concurrency model and compare it with Node's event loop. The price: no lazy loading (related data comes from explicit queries) and care with blocking calls. See [ADR 0002](adr/0002-sqlalchemy-async.md).
- **`worker.py`** reuses services, repositories and `NotifierClient` as they are — the layering is what makes a second entry point (not HTTP) cheap. It runs its two loops with `asyncio.gather` in one event loop; `run_forever` catches a failing round, so one loop never takes the other down.

## 3. Inside the notifier: layers and the request pipeline

```mermaid
flowchart LR
    req(["POST /notify"]) --> rl

    subgraph express["app.ts (createApp)"]
        rl["requestLogger"] --> json["express.json()<br/>limit 100kb"]
        json --> tok["requireInternalToken<br/><i>401 if wrong</i>"]
        tok --> val["validateBody(eventSchema)<br/><i>zod, 400 if invalid</i>"]
        val --> ctrl["notify.controller<br/><i>202 Accepted</i>"]
        ctrl --> svc["notification.service<br/>dedupe by event_id<br/>renderMessage(type)"]
        nf["notFound → 404"]
        eh["errorHandler<br/><i>last: catches throws</i>"]
    end

    svc --> log[/"logger (pino, JSON)"/]
    idx["index.ts<br/>config · wiring · listen()<br/>SIGTERM/SIGINT → lifecycle.ts"] -. "builds" .-> express
```

| Folder | Role | Why |
|---|---|---|
| `routes/` | Declares the endpoint and its middleware chain (auth → validation → controller). | Same idea as a FastAPI `APIRouter` or a Django `urls.py`: the URL map stays readable. |
| `middlewares/` | Cross-cutting concerns: request log, token check, body validation, 404, error handling. | In Express, everything that runs "around" a handler is a middleware; keeping them out of the controller is what stops the classic single-file spaghetti. |
| `schemas/` | zod schemas: the mirror of `api/app/schemas/events.py`. | Never trust what arrives over the network, even from our own API. The discriminated union on `type` also gives TypeScript the exact shape of `data` per Event. |
| `controllers/` | Reads `req.body` (already validated), calls the service, writes the response. | Thin, like a router in the API. |
| `services/` | `notify()`: dedupe by `event_id`, render subject/body per Event type, "send" (log). | Where "what to do with a notification" lives; tested with mocks, no HTTP. |
| `config/` | Env vars parsed and validated at startup (zod), logger. | Fail fast on bad config instead of at the first request. |
| `app.ts` vs `index.ts` | `createApp()` builds the app; `index.ts` only wires and calls `listen()`. | Tests use the app with supertest without opening a port. |
| `lifecycle.ts` | Graceful shutdown on SIGTERM/SIGINT, and exit(1) on an uncaught error (Docker restarts it: `restart: unless-stopped`). | A process in an unknown state shouldn't keep serving; the restart policy is what turns "crash" into "recover". |

Dependency injection here is done with **factory functions and closures** (`createNotificationService({ logger, timeZone })`) instead of classes + `Depends` — the idiomatic Node way. The dedupe `Map` lives in that closure, i.e. in process memory. The event loop and why that `Map` check is race-free are explained in [notifier/docs/event-loop.md](../notifier/docs/event-loop.md).

## 4. The flows that cross services

Every Event takes the same road: it's written to the `outbox_events` table in the same commit as the change it announces, and the worker's relay delivers it. Two things put Events there: a request (a), and the reminders loop (b). The relay (c) doesn't care which.

### a) An Event from a request (e.g. `application.created`)

```mermaid
sequenceDiagram
    autonumber
    actor U as User
    participant R as Router
    participant S as JobApplicationService
    participant DB as Postgres

    U->>R: POST /applications (JWT)
    R->>S: create(owner, data)
    S->>DB: insert job_applications + flush
    S->>S: publish(ApplicationCreatedEvent): adds an outbox row to the session
    S->>DB: commit (the Job Application and its outbox row, together)
    R-->>U: 201 Created
    Note over DB: the notifier isn't called during the request at all
```

### b) An Interview Reminder (no request involved)

```mermaid
sequenceDiagram
    autonumber
    participant W as worker (reminders loop)
    participant RS as ReminderService
    participant DB as Postgres

    loop every 15 min
        W->>RS: queue_due_reminders()
        RS->>DB: scheduled, not notified, in the next 24 h, open Job Application
        loop each due Interview
            RS->>RS: publish(InterviewReminderEvent, event_id = uuid5(interview, date))
            RS->>DB: notified = true
        end
        RS->>DB: commit (marks and outbox rows, together)
    end
```

### c) Delivery: the outbox relay

```mermaid
sequenceDiagram
    autonumber
    participant W as worker (outbox loop)
    participant OR as OutboxRelayService
    participant DB as Postgres
    participant N as notifier

    loop every 5 s
        W->>OR: relay_pending()
        OR->>DB: unsent, due (next_attempt_at <= now), attempts left, oldest first
        loop each pending Event
            OR->>N: POST /notify (X-Internal-Token)
            alt delivered
                N-->>OR: 202
                OR->>DB: sent_at = now, commit
            else failed
                N-->>OR: error / timeout
                OR->>DB: attempts + 1, next_attempt_at = now + 10 s, 20 s, 40 s... (max 1 h), commit
            end
        end
    end
    Note over N: a repeated event_id is dropped (in-memory dedupe)
```

**Why an outbox, and still no broker:**

- **Nothing is lost.** The change and its Event are one commit: if the notifier is down, or the API restarts, the Event waits in Postgres. The User's request never touches the notifier, so it never fails because of it.
- **At-least-once.** The relay sends first and marks afterwards: a crash in between means a duplicate, never a lost Event. Duplicates are caught because every Event has an `event_id` (a Reminder's is a uuid5 of Interview id + date) and the notifier drops ids it has seen.
- **Backoff, then dead letter.** A failed Event waits longer each time (10 s doubling up to 1 h). After 15 tries (about 6 hours) it's left unsent in the table for someone to look at.
- **Postgres is the queue.** One consumer, low volume: a broker would add a container without solving anything the outbox doesn't. Publishing to a broker reliably would need an outbox anyway.
- **Polling every 15 min for Reminders** instead of a timer per Interview: no cancelling jobs on reschedule; the cost is being up to 15 min late.

See [ADR 0004](adr/0004-reminders-worker-at-least-once.md) and [ADR 0005](adr/0005-transactional-outbox.md).

## 5. Security between parts

- **User → API:** JWT (`/auth/login`, `OAuth2PasswordBearer`), with expiration. A missing token and an invalid one are the same `not_authenticated` error. Ownership is enforced in repositories/services: another User's Job Application simply "doesn't exist" (404, not 403).
- **Login doesn't reveal which emails exist:** an unknown email still verifies the password against a dummy argon2 hash, so it takes as long as a wrong password (as Django's `ModelBackend` does).
- **worker → notifier:** a shared secret in the `X-Internal-Token` header (`INTERNAL_TOKEN`; the notifier refuses to start if it's shorter than 16 chars). Enough for two services on a private compose network; the notifier port is exposed to the host only for learning with curl.
- **Postgres** has no published port.

## 6. Known limits (on purpose) and what would change them

| Limit | Accepted because | Signal to change it | Likely fix |
|---|---|---|---|
| Notifier dedupe lives in memory. | A restart rarely coincides with a duplicate. | The notifier gets its own storage. | Persist sent `event_id`s. |
| Single worker assumed (reminders and outbox relay). | One person's job search. | Running more than one worker. | `SELECT … FOR UPDATE SKIP LOCKED` in both queries. |
| Dead letters (Events out of attempts) raise no alert. | Nobody is on call for a personal tracker. | Delivery starts to matter. | A query or metric on `sent_at IS NULL AND attempts >= max`. |
| The outbox table only grows. | Thousands of rows a year at most. | The table gets big. | Periodically delete rows sent more than N days ago. |
| `notified` means "queued", not "delivered". | A Reminder that ends as a dead letter is a rare case. | Reminders must be confirmed per Interview. | Look up the Interview's Reminder in the outbox. |
| "Sending" a Notification = a log line. | Stage 1 goal was the flow, not the channel. | A real email/push is wanted. | A sender adapter inside the notifier service (already `async`). |
| No rate limiting on `/auth/login`. | One user, a learning project. The timing fix already hides which emails exist. | The API is exposed to the internet. | A Redis-backed limiter (DRF's `throttle_classes` equivalent). |
| `/auth/register` answers 409 for an existing email. | Same as a default Django setup. | Account enumeration matters. | Email confirmation ("if the account doesn't exist, we sent you a link"). |

## 7. How the architecture is kept honest

- **Tests follow the layers:** services unit-tested with mocked repositories/ports; repositories and the critical flows (auth, reminders end-to-end, unit of work) tested against real Postgres; notifier services with mocks and routes with supertest.
- **The `quality-check` skill** (complexity ≤ 10, CRAP ≤ 30, coverage ≥ 80 % in services/repositories, DRY) runs before closing each stage.
- **ADRs** record every decision that had a real alternative, with its consequences, so the limits above are written down instead of forgotten.
