# notifier — Node.js + Express (TypeScript)

Receives Events from the API (`POST /notify`), validates them and produces a Notification. In stage 1, "sending" a Notification means logging it.

## Running it

From the repo root: `docker compose up --build`. It listens on http://localhost:3000.

To call it by hand:

```bash
curl -X POST localhost:3000/notify \
  -H "Content-Type: application/json" \
  -H "X-Internal-Token: <INTERNAL_TOKEN from your .env>" \
  -d '{"event_id":"6f1c2a8e-6c1b-4f7e-9a51-2a7d6b0c9e11","type":"application.created","occurred_at":"2026-11-29T15:00:00Z","recipient":{"email":"ana@example.com"},"data":{"application_id":1,"company":"Acme","position":"Dev"}}'
```

Follow the logs with `docker compose logs -f notifier`.

## Environment variables

| Variable | Purpose |
|---|---|
| `PORT` | HTTP port (default 3000). |
| `INTERNAL_TOKEN` | Secret the API must send in `X-Internal-Token` (at least 16 characters). |
| `LOG_LEVEL` | pino log level (default `info`). |
| `TIME_ZONE` | IANA time zone the reminders show the Interview time in (default `America/Argentina/Buenos_Aires`). An unknown one stops the process at startup. |

They are validated with zod at startup (`src/config/env.ts`): if one is missing, the process won't start.

## Scripts

```bash
docker compose exec notifier npm test                 # Vitest
docker compose exec notifier npm test -- --coverage
docker compose exec notifier npm run typecheck        # tsc --noEmit
docker compose exec notifier npm run lint             # ESLint (includes complexity ≤ 10)
docker compose exec notifier npm run duplication      # jscpd: blocks of 5+ repeated lines
```

`package.json` has an `overrides` entry: it forces nodemon's `minimatch` to `^11.0.8`. The latest nodemon (3.1.14) still asks for `minimatch ^10`, which has a moderate advisory (GHSA-g3hv-75wg-m249); version 11 fixes it and nodemon works with it. Drop the override once nodemon depends on a fixed version (`npm audit` will say so).

If you change dependencies in `package.json`, rebuild the image: `docker compose up --build notifier`. `node_modules` lives in an anonymous volume, not on your disk. To stop compose from reusing the old volume, use `docker compose up --build --renew-anon-volumes notifier`.

## Reloading on changes

In Compose the service runs under `nodemon`, which restarts Node when something in `src/` changes. It is configured in `nodemon.json`:

- `legacyWatch` checks the files every `pollingInterval` ms instead of waiting for file events. With Docker Desktop on Windows, the bind mount doesn't produce those events, so `node --watch` never restarts.
- `signal: SIGTERM` triggers the same graceful shutdown as `docker compose stop` (nodemon's default is `SIGUSR2`, which `src/index.ts` doesn't handle).

## TypeScript without compiling

Node 24 runs `.ts` files directly: it strips the type annotations before running the code (*type stripping*). That's why there's no `dist/` folder and no build step. Two consequences:

- **Node doesn't type-check.** A type error doesn't stop the code from running. Type checking is done by `npm run typecheck`.
- **Only "erasable" syntax is allowed.** No `enum`, `namespace` or constructor parameter properties (`erasableSyntaxOnly` in `tsconfig.json` forbids them). Imports include the `.ts` extension.

The classic alternative is compiling with `tsc` into `dist/` in a multi-stage Dockerfile and running `node dist/index.js` in production. It's worth knowing, but it adds nothing for this service.

## Structure

```
src/
  index.ts       Startup: config → dependencies → app.listen. Graceful shutdown on SIGTERM.
  app.ts         Builds the Express app (testable without opening a port)
  routes/        Endpoints and their middleware chain
  controllers/   Read the request, call the service, build the response
  services/      What to do with an Event (which message, to whom)
  middlewares/   Internal token, body validation, 404 and error handling
  schemas/       Event contract in zod (mirror of api/app/schemas/events.py)
  config/        Environment variables and logger
```

A request to `POST /notify` goes through `express.json()` → `requireInternalToken` → `validateBody(eventSchema)` → controller → `notificationService.notify`. If anything throws, Express skips the rest and jumps straight to `errorHandler`.

## Repeated Events

The service remembers the `event_id` of every Notification it sent, in a `Map` in memory. An Event that arrives again gets the same `202` and the same `notification_id`, but nothing is sent. This matters for `interview.reminder`: the API sends it first and marks the Interview afterwards, so a crash in between sends it twice, always with the same id.

The `Map` is lost when the process restarts (a repeat that arrives after a restart is sent again) and it never shrinks. Both are fine for one person's job search; persistence would fix them.

## Outside Docker (optional)

```bash
npm install
INTERNAL_TOKEN=a-16-character-token npm run dev
```
