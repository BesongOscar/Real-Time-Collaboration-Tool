# Auth API Contract

Base: `/api/v1` | Envelope: success → `{ success: true, data }`
error → `{ success: false, error: { code, message, details? } }`

The API applies a global `JwtAuthGuard`; routes marked `@Public()` — including all
four auth routes — skip it. Responses pass through a global `ResponseInterceptor`
and `GlobalHttpExceptionFilter`, so every success is wrapped in `data` and every
failure uses the error envelope above.

## POST /auth/register

Body: `{ email: string, username: string, password: string }`

- `email` — valid email, max 254 characters, lowercased and trimmed.
- `username` — 3–32 characters, lowercased and trimmed, must match `^[a-z0-9_-]+$`.
- `password` — 8–72 characters.

`201` → `data: { user: { id, email, username, avatarUrl }, accessToken: string }`

Set-Cookie: `refresh_token=<opaque>; HttpOnly; Path=/api/v1/auth; SameSite=Strict;
Secure (production only); Domain=<COOKIE_DOMAIN> (production only); Max-Age=1209600`

`409 EMAIL_TAKEN | USERNAME_TAKEN` — unique constraint, checked before insert and
mapped from Prisma `P2002` on a race.
`400 VALIDATION_ERROR` — `details` lists the offending field(s).

Throttling (active): login/register 5/min, refresh 30/min, invite-join 5/min per IP.
`429 RATE_LIMITED` is returned when a limit is exceeded.

## POST /auth/login

Body: `{ email, password }`

`200` → same shape as register, plus a new refresh cookie.

`401 INVALID_CREDENTIALS` — generic message; never reveal whether the email exists.
A dummy bcrypt comparison runs when the user is not found so timing stays similar.

## POST /auth/refresh

Body: none. The refresh cookie is required.

`200` → `data: { accessToken: string, user: { id, email, username, avatarUrl } }`,
plus a rotated refresh cookie. The old row is revoked inside a transaction and
`replacedBy` points at the new row.

`401 REFRESH_MISSING` — no cookie present.
`401 REFRESH_INVALID` — unknown or expired token. An expired row is revoked.
`401 REFRESH_REUSE` — the token was already revoked, or a concurrent rotation lost
the claim. Every active refresh token for that user is revoked, not just the token
family, and the reuse is logged. See `Decisions.md` #14.

## POST /auth/logout

Cookie optional. Always `204`, even when the token is unknown or missing.

Clears the refresh cookie and revokes the matching non-revoked row if one exists.

## Cookie

| Attribute  | Value                                                                              |
| ---------- | ---------------------------------------------------------------------------------- |
| Name       | `refresh_token`                                                                    |
| Storage    | Raw token in the cookie; only a SHA-256 hash is stored in `RefreshToken.tokenHash` |
| `HttpOnly` | Yes                                                                                |
| `SameSite` | `Strict`                                                                           |
| `Secure`   | Production only                                                                    |
| `Path`     | `/api/v1/auth`                                                                     |
| `Domain`   | `COOKIE_DOMAIN` in production only; host-only on localhost                         |
| `Max-Age`  | `REFRESH_TOKEN_TTL_DAYS` × 24h (default 14 days = 1209600s)                        |

## Rules

- Access token: Bearer JWT, 30 minutes by default (`JWT_ACCESS_TTL_SECONDS`), held
  in memory only (Zustand), never localStorage. Payload: `sub`, `email`, `username`.
- Client: on `401` → single-flight `POST /auth/refresh` → retry the original request
  once → otherwise clear the session and redirect to `/login?next=<path>`.
  Auth endpoints themselves are excluded from the retry loop.
- Session restore on app load: `AuthGate` calls `POST /auth/refresh` once before
  rendering the `(app)` route group.
- Concurrent `401`s share one refresh promise; they never trigger parallel rotations.
- Refresh tokens are opaque (`randomBytes(32)` base64url), not JWTs, and are stored
  hashed with SHA-256.
- Passwords are hashed with bcrypt (`bcryptjs`), cost 12 by default
  (`BCRYPT_ROUNDS`), cost 4 in unit tests. See `Decisions.md` #15.
- Every authenticated request must re-check membership/role from the database; never
  trust the JWT alone (Step 4 fix).
- Auth endpoints are not rate-limited yet; throttling is scheduled for Sprint 2
  (`Decisions.md` #8).
