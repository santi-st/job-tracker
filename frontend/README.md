# frontend

Web interface of the tracker: Next.js 16 (App Router) + React 19 + TypeScript, styled with CSS Modules and the design tokens from [`design/figma-plugin`](../design/figma-plugin/src/tokens.ts).

## Running it

From the repo root, with the rest of the environment:

```bash
docker compose up --build frontend   # also starts api, db and notifier
```

Open http://localhost:3001 (3000 on the host is the notifier's).

Fast Refresh works in compose through polling (`WATCH_POLL_INTERVAL_MS`, see `next.config.ts`): on Docker Desktop for Windows, file changes in a bind mount don't reach the container as events. Changes show up within about a second.

## Environment variables

| Variable                 | What for                                                                                                                                                     |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `API_URL`                | Where the Next.js **server** finds the API (`http://api:8000` in compose). Server-side only: no `NEXT_PUBLIC_` prefix, so it's never shipped to the browser. |
| `TIME_ZONE`              | IANA zone dates are shown in (default UTC). Dates are formatted on the server only: see `src/lib/dates.ts` for why.                                          |
| `WATCH_POLL_INTERVAL_MS` | File polling interval for Fast Refresh in Docker. Unset = no polling.                                                                                        |

## Sign in and the session

The browser never talks to the API. Next.js does, from its server:

1. The sign in form posts to a **Server Action** (`features/auth/actions.ts`), which calls `POST /auth/login` on the API.
2. The JWT goes into an **httpOnly** cookie (`features/auth/session.ts`): browser JavaScript can't read it, so an XSS can't steal it. It expires together with the token.
3. Pages that need the User call `getCurrentUser()` (`features/auth/current-user.ts`), which sends the token to `GET /auth/me`. No cookie or a 401 → redirect to `/sign-in`; any other API failure → `app/error.tsx`, without signing the User out.

The component that reads the session sits behind `<Suspense>` (with Cache Components that's required), so without a session the page would show "Loading…" for a moment before the redirect. `src/proxy.ts` avoids it: Next.js runs it before rendering anything under `/applications`, and it redirects to `/sign-in` when there is no session cookie. It's only a shortcut. It doesn't verify the token, so step 3 is still what protects the data, and what handles an expired or invalid one.

## Pages

| Route                                              | What                                                                                                                                                                                                          | Wireframe   |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- |
| `/`                                                | Redirects to `/applications` (`next.config.ts`, before any rendering)                                                                                                                                         |             |
| `/sign-in`, `/register`                            | Sign in and create an account                                                                                                                                                                                 | 1.1–1.3     |
| `/applications`                                    | The Job Applications, filterable by status (`?status=offer`), with loading, empty, no results and error states                                                                                                | 2.1–2.5     |
| `/applications/[id]`                               | One Job Application, its Interviews and its Notes, which are added, edited and deleted right there; change its status or delete it in a dialog, or go edit it; not found for a missing, foreign or invalid id | 3.1–3.6, D2 |
| `/applications/new`                                | Create a Job Application; errors show on their field                                                                                                                                                          | 4.1, 4.2    |
| `/applications/[id]/edit`                          | Edit its company, position and URL (the status has its own rules, so its own screen)                                                                                                                          | 4.3         |
| `/applications/[id]/interviews/new`                | Schedule an Interview                                                                                                                                                                                         | 5.1         |
| `/applications/[id]/interviews/[interviewId]/edit` | Reschedule an Interview                                                                                                                                                                                       | 5.2         |

Writes: a form's Server Action calls `features/<domain>/mutations.ts`. A failed write returns its errors to the form instead of throwing, so nothing typed is lost. A successful one calls `revalidatePath`, because the browser keeps the pages it already visited. For the same reason `ApplicationForm` has a `key`: without it, Edit would reopen with the old values.

The status options, and which ones are final, come from the API (`allowed_statuses`): the frontend keeps no copy of that rule. If the status changed in another tab, the API answers 409 and the dialog refreshes its options. Interviews work the same way: each one comes with its `allowed_statuses` and `can_reschedule`, and the detail shows only those actions. The screen adds one choice of its own: it offers "Mark as completed" only once the date has passed.

Errors: `app/applications/error.tsx` replaces the list when it can't load (2.5), keeping the top bar. An error in a **layout** skips its own segment's `error.tsx`, so the top bar's `UserMenu` catches API failures itself and only drops the greeting.

Interview dates: a form has no time zone, and the API stores an exact instant. `lib/local-time.ts` converts between the two on the server, with the User's zone (`TIME_ZONE`), so neither the browser's nor the container's clock matters. It uses `Temporal` through `temporal-polyfill`, until the container runs Node 26, which has it built in.

## API types

`src/lib/api/schema.d.ts` is generated from the API's OpenAPI document. After changing the API:

```bash
docker compose exec frontend npm run gen:api
```

`lib/api/client.ts` uses it through `openapi-fetch`: a path, body or field the API doesn't have is a type error.

## Types in your editor

The editor reads `node_modules` and `.next/types` from your machine, but the container has its own copies. After adding a dependency or a page, the app works while the editor shows errors such as `Type '"/applications/new"' does not satisfy the constraint '"/"'`. Update your copies, from `frontend/`:

```bash
npm ci               # after a dependency changes
npx next typegen     # after adding, moving or removing a page
```

If the errors stay, restart the editor's TypeScript server ("TypeScript: Restart TS Server" in VS Code).

## Checks

```bash
docker compose exec frontend npm run lint          # ESLint (complexity ≤ 10, React hooks rules), fails on warnings
docker compose exec frontend npm run format:check  # Prettier; `npm run format` rewrites
docker compose exec frontend npm run typecheck     # tsc
docker compose exec frontend npm test              # Vitest + Testing Library
docker compose exec frontend npm run coverage      # coverage of components/, features/, lib/
docker compose exec frontend npm run duplication   # jscpd
```

ESLint looks for bugs and Prettier decides the formatting: `eslint-config-prettier` turns off the ESLint rules that would fight it.

## Structure

```
src/
  app/          Routes (App Router). Pages only compose features. (auth)/ groups sign in and register.
  components/   Generic UI: knows no domain entity (StatusBadge, paginator, error message).
                The only place that imports Material UI (ADR 0006); theme/ holds the tokens and theme
  features/     One folder per domain (auth/, applications/): its components, queries, actions and rules
  lib/          Pure cross-cutting helpers: date/currency formatting, API status → label
  lib/api/      Server-only API client + generated types (the one non-presentation part of lib/)
  dev-tools/    Demo or evaluation helpers only, never product features
```

Material UI is wrapped, never imported from `features/` or `app/`: see [ADR 0006](../docs/adr/0006-mui-wrapped-in-components.md). The rules behind this split, and the one about keeping `useEffect` to a minimum, are in [CLAUDE.md](../CLAUDE.md).

## Notes for agents

`AGENTS.md` is written by `next dev` itself: this Next.js version differs from older training data, and its docs ship in `node_modules/next/dist/docs/`.
