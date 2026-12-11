---
name: quality-check
description: Checks cyclomatic complexity, CRAP score, duplication (DRY) and test coverage/quality in api/ (FastAPI), notifier/ (Node) and frontend/ (Next.js). Use before closing any project stage, or when asked to "check quality", "check complexity", "review coverage" or similar.
---

# Quality check

This skill audits the code against the standards defined in `CLAUDE.md` (section "Architecture and quality standards"): cyclomatic complexity ≤ 10 (ideally ≤ 5), CRAP ≤ 30 (ideally < 15), zero duplicated business logic, and coverage ≥ 80% in `services/` and `repositories/` (or their Node equivalent).

Don't fix anything automatically the first time: run the check, show the full report, and only then ask whether to go ahead with the refactors that are needed.

## 1. Find out what there is to audit

Look at what exists before assuming anything:

```bash
ls api/ 2>/dev/null
ls notifier/ 2>/dev/null
ls frontend/ 2>/dev/null
```

If any of the three services doesn't exist yet or has no code of its own (beyond an empty scaffold), say so explicitly in the report and continue only with the ones that have content.

## 2. `api/` (Python/FastAPI)

Check which tools are installed before running them (`pip show radon xenon pytest pytest-cov pylint jscpd 2>/dev/null`, or look at `requirements-dev.txt`/`pyproject.toml`). If one is missing, say so in the report instead of failing silently — don't install packages without saying so (see below if the network is restricted).

**Cyclomatic complexity** (per function/method):

```bash
radon cc api/app -s -a -nb
```

Read the grade per function (A–F). Flag as a violation every function with CC > 10 (grade D or worse, or C if the number is above 10); list separately the ones between 6 and 10 as "close to the limit".

**Maintainability** (a complement, it doesn't replace CC):

```bash
radon mi api/app -s
```

**Test coverage**, run inside Docker Compose so Postgres is available for the integration tests:

```bash
docker compose run --rm api pytest --cov=app --cov-report=term-missing --cov-report=json:coverage.json
```

From `coverage.json`, compute the specific % for `app/services/` and `app/repositories/` (not the project-wide one) — that's the number the 80% threshold refers to.

**CRAP score**: there's no standard Python tool that computes it directly. Approximate it yourself by combining the two previous data points per function, with this formula (the original CRAP formula):

```
CRAP(m) = CC(m)^2 * (1 - coverage(m))^3 + CC(m)
```

For the functions in `services/` and `repositories/` with CC ≥ 6 (trivial ones aren't worth computing), cross their complexity with whether a test exercises them directly, and compute the score. Flag as a violation anything above 30.

**Duplication (DRY)**:

```bash
pylint api/app --disable=all --enable=duplicate-code
```

or, if `jscpd` is available (it covers both languages at once):

```bash
npx jscpd api/app notifier/src --min-lines 5 --min-tokens 50
```

Report each duplicated block with its files and lines. Use judgment: duplicated *structure* (two routers with the same shape) is not a violation; duplicated *business logic or rules* is.

## 3. `notifier/` (Node/Express)

Same criteria, with Node-side tools. First check what's installed (`cat notifier/package.json`).

**Cyclomatic complexity**: if the project has ESLint configured, use the `complexity` rule:

```bash
cd notifier && npx eslint src   # the config (eslint.config.js) already includes complexity: ["error", 10]
```

If ESLint isn't configured yet, say so in the report — it's part of what's missing for this stage, not something the skill should install on its own.

**Coverage**, also through Compose so it starts whatever the service needs:

```bash
docker compose run --rm notifier npm test -- --coverage
```

Look at the % for `src/services/` specifically.

**CRAP score**: same manual calculation as in Python, crossing ESLint's complexity with Vitest's coverage for each function in `services/`.

**Duplication**: the `jscpd` run in the previous step already covers `notifier/src` if that path was passed.

## 3b. `frontend/` (Next.js)

Same criteria, with the scripts in `frontend/package.json`, run inside the container:

```bash
docker compose exec frontend npm run lint          # complexity: ["error", 10] + React hooks rules; fails on warnings
docker compose exec frontend npm run format:check  # Prettier
docker compose exec frontend npm run typecheck
docker compose exec frontend npm run coverage      # covers src/components, src/features, src/lib
docker compose exec frontend npm run duplication   # jscpd on src/
```

The 80% threshold applies to `src/features/` and `src/lib/` (where the frontend's logic lives). Pages in `src/app/` only compose and aren't unit-tested (Vitest can't render async Server Components). CRAP: same manual calculation, for functions in `features/` and `lib/`. Also check the `useEffect` rule from CLAUDE.md: list every `useEffect` (`grep -rn useEffect frontend/src`) and confirm each one has the comment naming the external system it syncs with.

## 4. If a tool is missing

If this environment's network is restricted and new packages can't be installed, don't try silently and don't ignore it: say explicitly which metric couldn't be computed and why (e.g. "couldn't compute CRAP in notifier/ because ESLint isn't installed — I'll add it once we have network access or it's run locally").

## 5. Final report

Build the report in this shape, without inventing numbers you didn't run:

```
## Quality check — <date>

### api/ (FastAPI)
- Complexity: OK | N functions above 10 (listed with file:line)
- services/repositories coverage: XX% (threshold 80%)
- CRAP > 30: list of functions, or "none"
- Duplication: none | listed blocks

### notifier/ (Node)
- (same format)

### frontend/ (Next.js)
- (same format, plus Prettier and the useEffect check)

### Verdict
✅ Stage ready to close — or — ⚠️ Pending: <concrete, actionable list of what to fix before moving on>
```

If there are violations, suggest the concrete refactor for each one (extract a function, add a test, move duplicated logic to a shared helper) before the user asks for more detail — but don't apply it without their confirmation.
