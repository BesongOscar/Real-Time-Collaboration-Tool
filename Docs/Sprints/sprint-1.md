# Sprint 1 — Authentication Walking Skeleton

| Field         | Value                                                                                         |
| ------------- | --------------------------------------------------------------------------------------------- |
| Status        | Completed                                                                                     |
| Sprint dates  | 10 Nov 2026 – 4 Dec 2026                                                                      |
| Report date   | 4 Dec 2026                                                                                    |
| Effort budget | 22 hrs (see `Decisions.md` #13)                                                               |
| Branch        | `sprint-1` → `main`                                                                           |
| Merge         | [PR #2](https://github.com/BesongOscar/Real-Time-Collaboration-Tool/pull/2), commit `dc88a12` |
| Commit range  | `405d56c..dc88a12`                                                                            |
| Owner         | Besong Oscar                                                                                  |
| Theme         | Authentication walking skeleton                                                               |

> Merged as PR [#2](https://github.com/BesongOscar/Real-Time-Collaboration-Tool/pull/2)
> after CI run [47242674724](https://github.com/BesongOscar/Real-Time-Collaboration-Tool/actions/runs/47242674724)
> passed, including e2e against Postgres on port 5434.

## Objective

Ship the first end-to-end authentication slice: register, log in, restore a session
on reload, refresh an expiring access token, and log out. The sprint also wires the
API-wide plumbing that later features depend on: the `/api/v1` prefix, credentialed
CORS, cookie parsing, response/error envelopes, startup environment validation, and
a global JWT guard with public-route opt-out. Contract: [`Docs/api/auth.md`](../api/auth.md).

## Outcome

The walking skeleton is implemented and verified locally and in CI. A user can
register, log in, reload without losing the session, and log out. Access tokens stay
in memory; opaque refresh tokens live in an httpOnly cookie, are stored hashed,
rotate on every refresh, and revoke all of the user's active sessions on reuse. The
web app has styled login, register, and dashboard pages behind an `AuthGate`.

What did not go to plan:

- The branch was pushed and opened as PR #2 only after the implementation pass, so
  the first complete CI run happened near the end of the sprint.
- Local e2e could not run because Docker Desktop was unavailable and no PostgreSQL
  was listening on `localhost:5433`; CI's PostgreSQL service covered it instead.
- `next build` initially failed on Next.js 16.4.0 with `SecurityFatalError`. The app
  was upgraded to 16.5.0, after which the build passed.

## Delivered

### 1. Auth endpoints and session model

- `POST /auth/register`, `POST /auth/login`, `POST /auth/refresh`, and
  `POST /auth/logout`, all under the global `/api/v1` prefix.
- Register validates `email`, `username` (3–32, `^[a-z0-9_-]+$`), and `password`
  (8–72), and returns `{ user, accessToken }` while setting the refresh cookie.
- Login is generic on failure (`INVALID_CREDENTIALS`) and runs a dummy bcrypt
  comparison when the user is absent.
- Refresh requires the cookie, rotates the token in a transaction, sets `replacedBy`,
  and returns `{ accessToken, user }`. Reuse revokes **all** active refresh tokens
  for the user (`Decisions.md` #14).
- Logout always returns `204`, clears the cookie, and revokes the matching row when
  present.
- Key files: `apps/api/src/auth/auth.controller.ts`,
  `apps/api/src/auth/auth.service.ts`, `apps/api/src/auth/auth-cookie.ts`,
  `apps/api/src/auth/auth.constants.ts`, `apps/api/src/auth/dto/`,
  `apps/api/src/auth/types/authenticated-user.ts`.
- Prisma model: `RefreshToken` in `apps/api/prisma/schema.prisma` (`tokenHash`,
  `familyId`, `expiresAt`, `revokedAt`, `replacedBy`).

### 2. API plumbing and guard

- `configureApp` applies `api/v1`, `cookie-parser`, credentialed CORS for
  `WEB_ORIGIN`, a whitelisting `ValidationPipe`, the global exception filter, and the
  response interceptor.
- `main.ts` only bootstraps Nest and delegates setup to `configureApp`, so e2e and
  production share the same configuration.
- Startup validation requires `DATABASE_URL` and `JWT_ACCESS_SECRET` (≥ 32 chars) and
  normalizes defaults for port, origin, JWT TTL, refresh TTL, and bcrypt cost.
- A global `JwtAuthGuard` protects every route unless marked `@Public()`.
- Key files: `apps/api/src/setup-app.ts`, `apps/api/src/main.ts`,
  `apps/api/src/app.module.ts`, `apps/api/src/config/env.validation.ts`,
  `apps/api/src/auth/auth.module.ts`,
  `apps/api/src/auth/guards/jwt-auth.guard.ts`,
  `apps/api/src/auth/strategies/jwt.strategy.ts`,
  `apps/api/src/auth/decorators/public.decorator.ts`,
  `apps/api/src/auth/decorators/current-user.decorator.ts`.

### 3. Web auth client

- Axios instance with `withCredentials` and the `/api/v1` base URL.
- Request interceptor attaches the in-memory access token.
- Response interceptor performs a single-flight refresh on `401` and retries the
  original request once; auth endpoints are excluded to avoid loops.
- Zustand store holds `user`, `accessToken`, and session status in memory only.
- `AuthGate` restores the session on load and redirects unauthenticated users to
  `/login?next=<path>`.
- Key files: `apps/web/lib/api.ts`, `apps/web/lib/auth-api.ts`,
  `apps/web/lib/auth-store.ts`, `apps/web/lib/auth-types.ts`,
  `apps/web/components/auth/auth-gate.tsx`.

### 4. Auth and app UI

- Branded auth layout with centered card, plus login and register forms with
  validation, loading states, error alerts, and correct cross-links.
- Authenticated app shell with header, avatar, username/email, and logout.
- Dashboard shows account status, session details, and a reload-to-restore check.
- Landing page links into login and register.
- Key files: `apps/web/app/(auth)/layout.tsx`,
  `apps/web/app/(auth)/login/page.tsx`, `apps/web/app/(auth)/register/page.tsx`,
  `apps/web/app/(app)/layout.tsx`, `apps/web/app/(app)/dashboard/page.tsx`,
  `apps/web/components/app/app-header.tsx`, `apps/web/app/page.tsx`.

### 5. Dependency and tooling

- `next` and `eslint-config-next` upgraded `16.4.0` → `16.5.0` after the security
  advisory blocked production builds (`Decisions.md` #16).
- CI env now supplies `JWT_ACCESS_SECRET` alongside the Postgres service.
- Key files: `apps/web/package.json`, `pnpm-lock.yaml`, `.github/workflows/ci.yml`.

### 6. Tests

- `apps/api/src/auth/auth.service.spec.ts` covers registration, duplicate handling,
  login success/failure, rotation, reuse revocation, expiry, and logout.
- `apps/api/src/app.controller.spec.ts` covers the health/root envelope.
- `apps/web/__tests__/page.test.tsx` covers the landing page.
- No auth e2e or single-flight refresh test exists yet (see gaps).

## Commit history

The branch is based on `405d56c` (`docs: add sprint 0 report and documentation
index`). Sprint 1 was delivered as one feature commit, one docs commit, and the merge
commit.

| Commit    | Date       | Message                                             |
| --------- | ---------- | --------------------------------------------------- |
| `67cc758` | 2026-12-04 | `feat: implement authentication walking skeleton`   |
| `b8b97d3` | 2026-12-04 | `docs: add sprint 1 report and align auth contract` |
| `dc88a12` | 2026-12-04 | Merge pull request #2 from `sprint-1`               |

## Decisions

Full rationale lives in [`Decisions.md`](../../Decisions.md).

| #   | Decision                                                     | Impact                                             |
| --- | ------------------------------------------------------------ | -------------------------------------------------- |
| 3   | Opaque refresh tokens, hash-only storage, reuse detection    | No refresh JWT; rotation is DB-backed              |
| 4   | Refresh token in an httpOnly cookie scoped to `/api/v1/auth` | Requires prefix, cookie parsing, credentialed CORS |
| 6   | Access token in memory; silent refresh on load + 401 retry   | No localStorage; `AuthGate` owns restore           |
| 11  | Postgres on host ports 5433 (dev) / 5434 (test)              | Local e2e needs the dev container; CI uses 5434    |
| 14  | Reuse revokes all active refresh tokens for the user         | Replay kills every session, not just one family    |
| 15  | `bcryptjs`, cost 12 default / 4 in tests                     | No native build step; fast unit tests              |
| 16  | Pin Next.js 16.5.0                                           | Patched build; keep App Router                     |

## Verification

Environment: Windows, Node 24, pnpm 10.32.1, local branch `sprint-1`, plus GitHub
Actions on PR #2. Docker Desktop was not running locally, so the dev PostgreSQL
container was unavailable.

| Check            | Command                          | Result                                                               |
| ---------------- | -------------------------------- | -------------------------------------------------------------------- |
| Typecheck        | `pnpm typecheck`                 | Pass — API `tsc --noEmit`; web `next typegen && tsc --noEmit`        |
| Lint             | `pnpm lint`                      | Pass — oxlint 0 warnings / 0 errors; eslint 0 problems               |
| Unit tests       | `pnpm test`                      | Pass — API 14/14 (2 suites), web 1/1                                 |
| API build        | `pnpm --filter api build`        | Pass — `nest build`, exit 0                                          |
| E2E tests        | `pnpm --filter api test:e2e`     | Not run locally — Docker daemon unavailable; passed in CI            |
| Production build | `pnpm --filter web build`        | Pass — exit 0 on Next.js 16.5.0; all routes prerendered              |
| CI               | GitHub Actions run `47242674724` | Pass — lint, typecheck, unit tests, and e2e against Postgres on 5434 |

CI run `47242674724` completed successfully on 4 Dec 2026. The CI e2e suite covers
the health/root routes, not the full auth flow; see the first gap below.

## Documentation produced

| Document                   | Change                                                                                                                                          |
| -------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `Docs/api/auth.md`         | Corrected register to `username`, refresh response to `{ accessToken, user }`, reuse scope to all active tokens, plus BCRYPT/TTL/cookie details |
| `Docs/Sprints/sprint-1.md` | This report                                                                                                                                     |
| `Docs/Sprints/README.md`   | Sprint 1 index entry now links this report                                                                                                      |
| `README.md`                | Status and documentation notes reflect Sprint 1                                                                                                 |
| `Decisions.md`             | Added reuse scope, `bcryptjs`, and Next.js pin (#14–#16)                                                                                        |

## Gaps, risks, and follow-ups

1. **Gap — no auth e2e.** Register → login → refresh → reuse replay is only covered by
   unit tests. Add an e2e spec once Postgres is available; it is the strongest guard
   against cookie/path/rotation regressions.
2. **Gap — no single-flight test.** The client deduplicates refreshes with one shared
   promise, but no test fires concurrent `401`s. Add a web unit test that mocks two
   failing requests and asserts one refresh call.
3. **Resolved — PR #2 and CI.** Merged as `dc88a12` after CI run `47242674724`
   passed. No action remains here.
4. **Risk — `SameSite=Strict`.** External top-level navigation to a join link will not
   send the refresh cookie on the first request (`Decisions.md` #5 is still open). The
   join page must tolerate an unauthenticated first paint or the cookie policy must
   change.
5. **Risk — no auth rate limiting.** Login, register, refresh, and invite-join are
   brute-force surfaces; throttling is deferred to Sprint 2 (`Decisions.md` #8).
6. **Risk — refresh reuse is user-wide.** A stolen-then-replayed token logs the user
   out everywhere. This is intentional but should be communicated in UI/support docs.
7. **Cleanup — commented-out legacy blocks** remain in `apps/api/src/app.module.ts`,
   `apps/api/src/app.controller.ts`, and `apps/api/test/app.e2e-spec.ts`. Remove them
   in a small chore commit.
8. **Follow-up — deployment env.** `COOKIE_DOMAIN`, `WEB_ORIGIN`, `JWT_ACCESS_SECRET`,
   and `DATABASE_URL` still need a real deployment target.

## Carryover

Committed scope for the next sprint:

- Add the auth e2e suite (register, login, refresh rotation, reuse revocation, logout).
- Add the concurrent-`401` single-flight test.
- Configure auth throttling (Sprint 2 scope per `Decisions.md` #8).

Optional follow-ups:

- Decide the join-link cookie strategy (`SameSite=Strict` vs `Lax`) before invite
  links ship.
- Remove the commented-out legacy blocks.
- Add coverage thresholds.

## Exit criteria

| Criterion                                                 | Implemented | Verified                                                       |
| --------------------------------------------------------- | ----------- | -------------------------------------------------------------- |
| Register stores a bcrypt-hashed password                  | Yes         | Yes — unit test                                                |
| Login returns an access token and sets the refresh cookie | Yes         | Partial — signing tested; cookie set in controller is untested |
| Reload restores the session from the refresh cookie       | Yes         | Yes — build/manual path; no automated test                     |
| Concurrent `401`s trigger one refresh                     | Yes         | No — not tested                                                |
| Replaying a revoked token revokes all user tokens         | Yes         | Yes — unit test                                                |
| Logout clears the cookie and returns `204`                | Yes         | Partial — revocation tested; cookie/`204` untested             |
| Unauthenticated `(app)` routes redirect to `/login`       | Yes         | Yes — `AuthGate`; no automated test                            |
| Auth pages and responsive design                          | Yes         | Yes — local build and review                                   |
| API e2e suite green                                       | Yes         | Yes — CI run `47242674724` (health/root only)                  |
| Branch merged to `main`                                   | Yes         | Yes — PR #2, `dc88a12`                                         |

## References

- [`Docs/api/auth.md`](../api/auth.md) — auth contract
- [`Docs/Database/schema.md`](../Database/schema.md) — `User` and `RefreshToken`
- [`Decisions.md`](../../Decisions.md) — #3, #4, #6, #8, #11, #14–#16
- [`Docs/Sprints/sprint-0.md`](sprint-0.md) — foundation and Sprint 1 carryover
