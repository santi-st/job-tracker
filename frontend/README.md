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
| `WATCH_POLL_INTERVAL_MS` | File polling interval for Fast Refresh in Docker. Unset = no polling.                                                                                        |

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
  app/          Routes (App Router). Pages only compose features.
  components/   Generic UI: knows no domain entity (StatusBadge, paginator, error message)
  features/     One folder per domain (applications/, interviews/, notes/): its components, hooks and rules
  lib/          Pure cross-cutting helpers: date/currency formatting, API status → label
  dev-tools/    Demo or evaluation helpers only, never product features
```

The rules behind this split, and the one about keeping `useEffect` to a minimum, are in [CLAUDE.md](../CLAUDE.md).

## Notes for agents

`AGENTS.md` is written by `next dev` itself: this Next.js version differs from older training data, and its docs ship in `node_modules/next/dist/docs/`.
