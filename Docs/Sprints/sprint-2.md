# Sprint 2 - Workspaces, Membership, and Security

| Field         | Value                                                                 |
| ------------- | --------------------------------------------------------------------- |
| Status        | Completed (local implementation; pending PR/merge)                    |
| Sprint dates  | TBD                                                                   |
| Report date   | 2026-12-21                                                            |
| Effort budget | TBD                                                                   |
| Branch        | `sprint-2`                                                            |
| Merge         | TBD                                                                   |
| Commit range  | TBD                                                                   |
| Owner         | Besong Oscar / team                                                   |
| Theme         | Workspaces, membership, invites, and request throttling               |

## Objective

Deliver Sprint 2 workspace foundations: authenticated users can create workspaces, join
by invite link/code, manage members by role, and the API enforces DB-backed membership
and request throttling. This sprint also makes role/membership decisions take effect on
the next request.

## Outcome

The Sprint 2 backend and web workspace flow are implemented in the working tree. A user
can create a workspace (creator becomes `OWNER`), list workspaces, open a workspace,
view/copy an invite link, join via `/join/:inviteCode`, and manage members according to
role rules. The API now applies global throttling and workspace-specific guards.

Verification was run locally (including API e2e against the local test Postgres on port
`5434`). No PR/merge was created as part of this work.

## Delivered

### 1. Workspace API and membership rules

- Workspace create/list/get/update/delete endpoints under `/api/v1/workspaces`.
- Invite join endpoint: `POST /api/v1/workspaces/join/:inviteCode` (idempotent join).
- Member list/role update/removal endpoints under `/api/v1/workspaces/:workspaceId/members`.
- Creator becomes the single `OWNER` in the same transaction as workspace creation.
- Invite regeneration replaces the invite code; old links become invalid.
- Member removal unassigns that member's tasks in the workspace (`assigneeId -> null`) in
  the same transaction.
- Key files: `apps/api/src/workspaces/workspaces.controller.ts`,
  `apps/api/src/workspaces/workspace.controller.ts`,
  `apps/api/src/workspaces/workspace-members.controller.ts`,
  `apps/api/src/workspaces/workspaces.service.ts`,
  `apps/api/src/workspaces/workspaces.module.ts`,
  `apps/api/src/workspaces/dto/`,
  `apps/api/src/workspaces/guards/workspace-member.guard.ts`,
  `apps/api/src/workspaces/guards/workspace-roles.guard.ts`,
  `apps/api/src/workspaces/invite-code.ts`.

### 2. Authorization and throttling

- DB-backed `WorkspaceMemberGuard` loads membership per request and attaches it to the
  request (`403 NOT_A_MEMBER` when absent).
- `WorkspaceRolesGuard` enforces `@Roles(...)` (`403 ROLE_REQUIRED`).
- Global `ThrottlerModule` configured; `ThrottlerGuard` runs before `JwtAuthGuard`.
- Auth throttles: login/register 5/min, refresh 30/min. Invite join throttled at 5/min.
- `429` responses map to `RATE_LIMITED` in the global exception filter.
- Key files: `apps/api/src/app.module.ts`,
  `apps/api/src/common/throttling.constants.ts`,
  `apps/api/src/auth/auth.controller.ts`,
  `apps/api/src/common/filters/http-exception.filter.ts`.

### 3. Web workspace flow

- Dashboard lists workspaces and provides create-workspace action.
- Workspace switcher in the app header.
- Workspace page shows workspace details and invite link (copy); owner/admin can regenerate.
- Join route (`/join/[inviteCode]`) calls join API and shows joined/already-member/error states.
- Members page lists members; owner can change member/admin roles; owner/admin can remove
  eligible members (UI respects role rules).
- Key files: `apps/web/app/(app)/dashboard/page.tsx`,
  `apps/web/app/(app)/layout.tsx`,
  `apps/web/app/(app)/join/[inviteCode]/page.tsx`,
  `apps/web/app/(app)/workspaces/[workspaceId]/page.tsx`,
  `apps/web/app/(app)/workspaces/[workspaceId]/members/page.tsx`,
  `apps/web/components/workspace/`,
  `apps/web/components/app/app-header.tsx`,
  `apps/web/lib/workspace-api.ts`,
  `apps/web/lib/workspace-store.ts`,
  `apps/web/lib/workspace-types.ts`.

### 4. Tests

- Unit tests for workspace guards and workspace service.
- API e2e tests for auth, workspaces membership/roles/invite behavior, and throttling.
- E2E test harness configured with shared setup and DB reset (`maxWorkers: 1`).
- Key files: `apps/api/src/workspaces/guards/*.spec.ts`,
  `apps/api/src/workspaces/workspaces.service.spec.ts`,
  `apps/api/test/auth.e2e-spec.ts`,
  `apps/api/test/workspaces.e2e-spec.ts`,
  `apps/api/test/throttle.e2e-spec.ts`,
  `apps/api/test/db.ts`,
  `apps/api/test/setup-e2e.ts`,
  `apps/api/test/jest-e2e.json`.

## Decisions

| #   | Decision | Impact |
| --- | -------- | ------ |
| 8   | Throttler configured for auth/invite-join routes (Sprint 2) | Brute-force protection on sensitive endpoints; `429 RATE_LIMITED` |
| -   | Workspace roles are DB-backed per request | Role/membership changes apply on next request without re-login |
| -   | Invite join is idempotent | Existing members get `200` with `joined: false`; no duplicate membership |
| -   | Invite codes are random URL-safe tokens; regeneration invalidates old code | Old invite links fail with `INVITE_INVALID` after regeneration |

## Verification

Environment: Windows, local workspace, Docker test Postgres available on `localhost:5434`.

| Check | Command | Result |
| --- | --- | --- |
| API typecheck | `pnpm --filter api typecheck` | Pass |
| API lint | `pnpm --filter api lint` | Pass |
| API unit tests | `pnpm --filter api test` | Pass - 5 suites, 27 tests |
| API e2e tests | `pnpm --filter api test:e2e` | Pass - 4 suites, 11 tests (test DB on port 5434) |
| Web typecheck | `pnpm --filter web typecheck` | Pass |
| Web lint | `pnpm --filter web lint` | Pass |
| Web unit tests | `pnpm --filter web test` | Pass - 1 suite, 1 test |

Notes:
- API e2e required the test DB container (`postgres-test`, port `5434`) and `.env.test`.
- The workspaces e2e spec uses an isolated Nest app per test to avoid in-memory throttler
  state leaking across tests.

## Documentation produced

| Document | Change |
| --- | --- |
| `Docs/api/workspaces.md` | New workspace/membership API contract |
| `Docs/api/auth.md` | Added active throttling / `RATE_LIMITED` note |
| `Docs/README.md` | Added workspaces API doc link |
| `Docs/Sprints/sprint-2.md` | This report |
| `Docs/Sprints/README.md` | Added Sprint 2 index entry |

## Gaps, risks, and follow-ups

1. **Gap - no leave-workspace flow.** Members cannot remove themselves (`CANNOT_REMOVE_SELF`).
2. **Gap - no owner transfer endpoint.** Owner role is immutable via member-role endpoint.
3. **Risk - throttler storage is in-memory.** Limits are per app instance; multi-instance
   deployments need shared storage.
4. **Risk - no workspace-scoped rate limits beyond invite join.** Only auth/join routes are
   explicitly throttled.
5. **Follow-up - run full CI on PR.** Local checks passed; CI should confirm the same.
6. **Follow-up - add web tests for workspace flows.** Current web tests cover only landing page.

## Carryover

- Add owner-transfer/leave-workspace product rules.
- Add web integration tests for create/join/manage flows.
- Add remaining Sprint 3 scope (projects/tasks/messages as planned).

## References

- [`Docs/api/workspaces.md`](../api/workspaces.md)
- [`Docs/api/auth.md`](../api/auth.md)
- [`Docs/Database/schema.md`](../Database/schema.md)
- [`Decisions.md`](../../Decisions.md)