# CLAUDE.md

## What this project is

A learning and practice project, under continuous development (not a weekend hack). It started as preparation for job searches that ask for **FastAPI** and/or **Node.js** on the backend (for example Muttdata — Senior Python Fullstack Engineer role, asking for Node.js and/or Python with FastAPI or similar), but the goal goes beyond a single interview: it's about gaining real fluency in both stacks, with Docker as the foundation of the whole environment.

My real experience is Python/Django/DRF (strong). **FastAPI and Node.js are the two areas to strengthen**, so the project touches both on purpose.

It's not for production, nor a polished portfolio in the sense of "impressing at a glance" — it's for having concrete examples of my own that I can explain solidly, and for the code itself to be honest about what I understand and what I'm still learning.

## About me (context for you, Claude)

- Santiago Miró, Senior Full Stack Developer, Buenos Aires, Argentina. 6+ years as a developer.
- Strong stack: Python, Django, DRF, React, Next.js, TypeScript, PostgreSQL, GraphQL, Docker, GCP/GKE, Celery/Redis/RQ, TDD.
- **FastAPI**: I've used it in specific cases, it's not my main tool. I know the concepts (Pydantic, async, dependency injection with `Depends`) but I want to really practice it, not just repeat the theory.
- **Node.js**: no professional experience. We start from scratch here — explain the concepts as they come up (event loop, callbacks/promises/async-await, how an Express project is structured, `package.json`, etc.) as if it were my first time with the language. Don't assume I know the basics of the server-side JS/Node ecosystem (I do know client-side JS/TS, from React).
- **Docker**: I already use it (GKE, Argo CD), so no need to explain the basics — but if something is specific to dockerizing a Node project or a multi-service environment, the detail is welcome.
- I have time to dedicate to this seriously, it's not a race against the clock. Prioritize depth and me understanding what I write over speed.

## Language

- Code, comments, docs (READMEs, `CONTEXT.md`, ADRs), skills and user-facing strings are in **English**.
- Talk to me in **Spanish** (Rioplatense) in the chat.

## How it's built

Two services, separated on purpose to practice both stacks, all running under **Docker** (Docker is mandatory for this project, not optional: the whole environment comes up with Docker Compose, including the database).

Functional excuse: a **job search tracker** (dogfooding — I use it while I'm looking for work).

### 1. `api/` — FastAPI (Python)

The application's main API.

- **FastAPI** + **Pydantic** for models and validation.
- **PostgreSQL** as the database (SQLAlchemy + Alembic for migrations), running as its own container in compose.
- **JWT** for authentication (login, protected endpoints, expiration and basic permission handling).
- Minimal entities: `User`, `JobApplication` (company, position, status, interview date), `Note` (notes from each conversation with a recruiter).
- One **background task**: when creating or updating a `JobApplication` with an upcoming interview date, trigger a reminder. It's for practicing the difference between FastAPI's `BackgroundTasks` (short post-response tasks) and when something more robust would be needed (a Celery/RQ-style queue, which I already know from Django).
- Tests (pytest) and a README on how to run it.
- Automatic OpenAPI documentation.

### 2. `notifier/` — Node.js + Express (TypeScript)

A separate microservice, the **main learning zone**.

- Receives an HTTP event from the FastAPI API (for example `POST /notify`) and "sends" it (logging it or writing it to a file is enough — no real email provider needed, at least at first).
- It's for touching, with real examples in the code: the event loop, `async/await`, how an Express server is built, environment variables, the typical structure of a Node project.
- Expandable later: an endpoint to list notifications, its own persistence, etc.

### Communication between services

The FastAPI API sends a request to the Node service when something relevant happens. It's a good real example for thinking about and explaining when a direct call is enough and when a message queue (Redis, RabbitMQ) would be needed — keep adding to that discussion as the project grows, no need to settle it up front.

### Docker

- The whole environment (API, notifier, Postgres, and whatever gets added) comes up with **a single `docker compose up`**.
- Each service has its own `Dockerfile`.
- Environment variables via `.env` / `.env.example`, never hardcoded.
- As the project grows, keep compose as the standard way to run and test everything — not an alternative to standalone `venv`/`npm install`, but the main path.

## Architecture and quality standards

This is as much a part of the learning as FastAPI or Node themselves: I want to come out of this project knowing how to structure a layered backend, not just "make it work". No business logic stuffed into endpoints, and no models that do everything.

### Layered structure — `api/` (FastAPI)

Strict separation of responsibilities, inspired by clean/hexagonal architecture but without over-engineering:

```
api/app/
  routers/      # Pure HTTP: receives the request, validates with the schema, calls the service, returns the response. No logic here.
  schemas/      # Pydantic: input/output contracts (never expose the SQLAlchemy model directly)
  services/     # Business logic. Doesn't know about HTTP or SQL directly.
  repositories/ # Data access (SQLAlchemy). The service doesn't build queries, it asks the repository for them.
  integrations/ # Adapters to external systems (the notifier HTTP client). They implement the ports in services/ports.py.
  models/       # SQLAlchemy models (persistence)
  core/         # Config, security (JWT), shared dependencies
  main.py
```

A simple rule to decide where each thing goes: if it's "what happened in the HTTP?" → router. If it's "what does this mean for the business?" → service. If it's "how do I store/query it?" → repository.

### Layered structure — `notifier/` (Node/Express)

The same principle, applied to Node:

```
notifier/src/
  routes/       # Defines the endpoints and delegates to the controller
  controllers/  # Reads the request, calls the service, builds the response
  services/     # Business logic (this is where "what to do with the notification" lives)
  middlewares/  # Validation, error handling, logging
  schemas/      # zod contracts (mirror of the API's Event schemas)
  config/
  app.ts        # Builds the Express app (testable without opening a port)
  index.ts      # Startup only
```

No single `index.ts` with everything inside — that's exactly the spaghetti I want to avoid, and a typical mistake of someone new to Node (me).

### Target metrics (both services)

It doesn't have to be perfect, but there should be a clear ceiling to detect when something is getting complicated:

- **Cyclomatic complexity (CC)**: ≤ 10 per function/method, ideally ≤ 5. If a function exceeds it, that's a signal to refactor (extract a function, simplify conditionals, early returns).
- **CRAP score**: ≤ 30 as a hard limit, aim for < 15. Since CRAP combines complexity and test coverage, a complex function *without* tests shoots it up fast — the way out is almost always to simplify or to test, not to ignore it.
- **DRY**: zero duplicated business logic across layers or across services. Duplicated *structure* (two routers with a similar shape) is fine; duplicated *decisions* (the same validation or rule written twice) is not.
- These metrics are a signal, not a goal in themselves — if lowering a number means a forced, less readable abstraction, tell me and we'll discuss it.

### Testing

- **Test pyramid**: mostly unit tests (fast, no real IO), a few integration tests (against real Postgres, via Docker) for the critical flows (auth, the end-to-end notification flow).
- **Unit tests**: follow AAA (Arrange-Act-Assert) and the FIRST principles (Fast, Independent, Repeatable, Self-validating, Timely). One concept per test, names that describe the expected behavior, not the implementation.
- In `api/`: **services** are tested by mocking the repository (they don't hit the real database); **repositories** are tested with real integration against Postgres.
- In `notifier/`: **services** are tested with mocks; routes/controllers with lightweight integration tests (supertest or similar).
- Target coverage: ≥ 80% in `services/` and `repositories/` (where the logic that matters lives), without chasing 100% in trivial layers (thin routers, schemas).

## How I want you to work with me here

- Prioritize the project working end to end at each stage (see below) before adding the next one.
- When you write Node/Express code, add short comments explaining the *why* of patterns that aren't obvious coming from Python/Django (why something is async, what a middleware does, what `req`/`res` are).
- Leave a `README.md` in each service on how to run it (inside and outside Docker if applicable, environment variables, how to run migrations, how to run tests).
- At the end of each work session, a short summary of what's working and what's next — so the real state of the project is clear at any time.
- Before closing a stage, run the `quality-check` skill (see `.claude/skills/quality-check/SKILL.md`) and show me the result. If something doesn't meet the threshold, we fix it before moving on — debt doesn't carry over from one stage to the next.

## Stages (by goal, not by date)

The project moves forward in stages. There are no fixed dates — each stage is done when its goal is met, not by the calendar.

1. **Functional base**: both services start with Docker Compose, with the layered structure applied from the start (no starting with spaghetti to "clean up later"). The API has JWT and basic CRUD for `JobApplication` against Postgres, and the notifier receives and logs a test event from the API.
2. **Real background task**: the API automatically sends the reminder to the notifier based on a `JobApplication`'s interview date, with unit tests (mocked service) and at least one integration test of the full flow.
3. **Node solidity**: a cleaner notifier structure (separate routes/controllers/services, error handling, input validation), and being able to explain the event loop and async/await fluently with examples from the code already written.
4. **FastAPI solidity**: review permissions, HTTP error handling, complete OpenAPI documentation, and compare thoughtfully against Django/DRF.
5. **Open extension**: from here on, add whatever makes sense (a Next.js frontend consuming the API, another entity, another integration) depending on what I need for the job search or simply to keep learning.

Each stage closes only if it passes the quality check skill (the complexity/CRAP/coverage thresholds from the previous section).

## Agent skills

### Issue tracker

Issues live in this repo's GitHub Issues (via the `gh` CLI). See `docs/agents/issue-tracker.md`.

### Triage labels

Default vocabulary: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `CONTEXT.md` + `docs/adr/` at the repo root. See `docs/agents/domain.md`.
