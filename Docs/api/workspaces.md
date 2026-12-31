# Workspaces API Contract

Base: `/api/v1` | Envelope: success -> `{ success: true, data }`
error -> `{ success: false, error: { code, message, details? } }`

All workspace routes require a valid access token (global `JwtAuthGuard`).
Role and membership checks are DB-backed per request, so role changes take effect on
the next request (no re-login).

## Roles

- `OWNER` - manages roles, deletes the workspace, regenerates invite, renames workspace, removes members.
- `ADMIN` - renames workspace, regenerates invite, removes `MEMBER`s.
- `MEMBER` - read-only workspace access.

## POST /workspaces

Body: `{ name: string, description?: string }`

- `name` - 1-80 chars, trimmed.
- `description` - optional, max 280 chars, trimmed.

`201` -> `data: { id, name, description, inviteCode, role: "OWNER", memberCount }`

Side effect: creates the workspace and the creator's `WorkspaceMember` row as `OWNER`
in the same transaction.

`400 VALIDATION_ERROR` - invalid body.

## GET /workspaces

`200` -> `data: { workspaces: [{ id, name, description, role, memberCount }] }`

Returns workspaces the current user belongs to, newest first.

## POST /workspaces/join/:inviteCode

`200` -> `data: { workspace: { id, name, description, role, memberCount }, joined: boolean }`

- `joined: true` - a new `MEMBER` membership was created.
- `joined: false` - the caller was already a member (idempotent join).

`404 INVITE_INVALID` - unknown invite code.
`429 RATE_LIMITED` - throttled (5 requests per minute per IP on this route).

## GET /workspaces/:workspaceId

Requires membership.

`200` -> `data: { id, name, description, inviteCode, role, memberCount }`

`403 NOT_A_MEMBER` - caller is not a workspace member.

## PATCH /workspaces/:workspaceId

Requires role `OWNER` or `ADMIN`.

Body: `{ name?: string, description?: string }` (at least one field required)

`200` -> `data: { id, name, description, inviteCode, role, memberCount }`

`400 VALIDATION_ERROR` - empty body / invalid fields.
`403 NOT_A_MEMBER | ROLE_REQUIRED`.

## DELETE /workspaces/:workspaceId

Requires role `OWNER`.

`204` - workspace deleted (cascades workspace members/messages/tasks/files per schema).

`403 NOT_A_MEMBER | ROLE_REQUIRED`.

## POST /workspaces/:workspaceId/invite/regenerate

Requires role `OWNER` or `ADMIN`.

`200` -> `data: { id, name, description, inviteCode, role, memberCount }`

Side effect: replaces the invite code; the previous invite link becomes invalid.

`403 NOT_A_MEMBER | ROLE_REQUIRED`.

## GET /workspaces/:workspaceId/members

Requires membership.

`200` -> `data: { members: [{ userId, role, joinedAt, user: { id, email, username, avatarUrl } }] }`

Members are ordered by role (`OWNER`, `ADMIN`, `MEMBER`) then join time.

`403 NOT_A_MEMBER`.

## PATCH /workspaces/:workspaceId/members/:userId

Requires role `OWNER`.

Body: `{ role: "OWNER" | "ADMIN" | "MEMBER" }`

`200` -> `data: { userId, role, joinedAt, user: { ... } }`

Rules:
- the workspace `OWNER` role cannot be changed (`400 OWNER_ROLE_IMMUTABLE`).
- assigning `OWNER` is not supported by this endpoint (`400 OWNER_TRANSFER_UNSUPPORTED`).

`400 VALIDATION_ERROR | OWNER_ROLE_IMMUTABLE | OWNER_TRANSFER_UNSUPPORTED`.
`403 NOT_A_MEMBER | ROLE_REQUIRED`.
`404 MEMBER_NOT_FOUND`.

## DELETE /workspaces/:workspaceId/members/:userId

Requires role `OWNER` or `ADMIN`.

`204` - member removed.

Rules:
- a member cannot remove themselves (`400 CANNOT_REMOVE_SELF`); leave flow is out of scope.
- `ADMIN` cannot remove `OWNER` or `ADMIN` (`403 ROLE_REQUIRED`).
- `OWNER` cannot be removed (`400 OWNER_ROLE_IMMUTABLE`).
- removing a member unassigns their tasks in that workspace (`assigneeId -> null`) in the same transaction.

`400 CANNOT_REMOVE_SELF | OWNER_ROLE_IMMUTABLE`.
`403 NOT_A_MEMBER | ROLE_REQUIRED`.
`404 MEMBER_NOT_FOUND`.

## Notes

- Invite codes are random, URL-safe, and unique. Regeneration invalidates the old code.
- Workspace task unassignment on member removal is enforced in application code (the
  `Task.assignee` relation uses `onDelete: SetNull`, but removal is a membership delete,
  not a user delete).
- Auth throttling is active (`RATE_LIMITED`): login/register 5/min, refresh 30/min,
  invite-join 5/min per IP.