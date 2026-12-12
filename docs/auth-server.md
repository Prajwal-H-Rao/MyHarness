# Auth Server

Consolidated documentation for `apps/auth-server`. 

Standalone auth server. **Node.js + Express 5. TypeScript.** 

Package `@myharness/auth-server`. Runtime dependencies: Express, jsonwebtoken, pg.  Password hashing: bcryptjs. Everything else uses Node built-ins (`node:crypto`, `node:fs`). 

In the monorepo, auth backend = `apps/auth-server`. 

## What it does

Three jobs. 

1. **Signing.** Issues signed tokens. Verifies signed tokens. JWT with HS256 (HMAC-SHA256). No external key store. `jsonwebtoken`. 
2. **Registration.** Creates accounts. Hashes passwords with bcryptjs (SHA-256 pre-hash, cost 12). Rejects duplicate emails. Registration cannot self-assign roles. 
3. **Authorization.** Checks roles and permissions. Role-based access control. 

## What it provides

Used by `apps/llm-server` and any caller. Satisfies part of harness feature `Authentication and workspace access`. 

- `apps/auth-server` provides token signing, registration, and authorization. 
- `apps/llm-server` calls `apps/auth-server` `POST /auth/authorize`. 
- `apps/harness` uses next-auth + `apps/auth-server`. `apps/llm-server` uses access tokens. `/workspace` requires a session and `workspace:read` on the server. 

## Token storage (secure)

- apps/auth-server issues JWT access + refresh. 
- `apps/harness` uses **next-auth**. next-auth session cookie is **HttpOnly**, **Secure** (prod), **SameSite=Lax**, encrypted + signed with `AUTH_SECRET`. 
- apps/auth-server tokens are kept **server-side** in next-auth `token`. NOT exposed in `/api/auth/session`. NOT in `localStorage`. NOT a JS-readable cookie. 
- Normal email login uses next-auth **Credentials**. OAuth uses Google/GitHub. Same `jwt` logic. 
- Read tokens server-side. `auth()` gives session (no token). Use `getToken` from `next-auth/jwt` with `AUTH_SECRET` to read `accessToken`/`refreshToken` from the HttpOnly cookie. Forward `accessToken` as `Authorization: Bearer` to `apps/llm-server`. `/api/auth/session` does not expose them. 

## Now provided by auth server

- `POST /auth/oauth`. Generate JWT access + refresh after next-auth OAuth. 
- OAuth itself is done by next-auth in `apps/harness`. No backend Google/GitHub OAuth endpoints. 
- Account linking. provider+id. Verified-email link. No unverified-email link. 
- JWT access token + refresh token. Register, login, OAuth. 
- Refresh rotation + reuse-family-revoke. Logout revoke. `POST /auth/refresh`, `POST /auth/logout`. 
- Server-side authorization. `POST /auth/authorize`. 

## Still needed for harness auth

Not provided here. 

- Google + GitHub OAuth client credentials. Registered in next-auth (`AUTH_GOOGLE_ID/SECRET`, `AUTH_GITHUB_ID/SECRET`). `AUTH_SECRET`. 
- `apps/llm-server` agent endpoints use tokens. Harness `apps/harness` uses next-auth + `POST /auth/oauth`. `apps/llm-server` is not wired to agent runs. Workspace and admin pages are authorized server-side. 
- `/workspace` now requires a server-side session and `workspace:read`. 
- Harness session storage. Where to store tokens in browser. 
- Access-token revocation. `logout all`. 
- Secret storage and rotation. `AUTH_JWT_SECRET`. 
- Role assignment. No HTTP endpoint creates `admin`. Use the bootstrap CLI or the admin UI. 

## Layout

- `src/main.ts` — process entry. Reads env. Starts Express. 
- `src/jwt.ts` — JWT HS256 sign and verify with `jsonwebtoken`. 
- `src/password.ts` — bcryptjs hashing. Legacy PBKDF2 verify. 
- `src/authorization.ts` — roles and permissions. 
- `src/server.ts` — Express routes. 
- `src/middleware.ts` — CORS, JSON errors, Bearer, 404/405. 

## Run

```bash
cd apps/auth-server
npm run dev
```

Default port `4000`. Set `PORT`. Build `npm run build`. Start `npm start`. 

## Configuration

Environment variables. 

- `AUTH_JWT_SECRET` — HMAC signing secret. Required in production. A development default is used otherwise with a warning. 
- `AUTH_TOKEN_TTL_SECONDS` — access token lifetime. Default `3600`. 
- `AUTH_REFRESH_TOKEN_TTL_SECONDS` — refresh token lifetime. Default `86400`. 
- `AUTH_OAUTH_SECRET` — required shared secret. Require `X-OAuth-Secret`. Only the next-auth server should call `/auth/oauth`. 
- `AUTH_CORS_ORIGIN` — CORS origin for browser calls. Default `http://localhost:3000`. 
- `AUTH_JWT_ISSUER` — optional `iss` claim and required issuer on verify. 
- `AUTH_JWT_AUDIENCE` — optional `aud` claim and required audience on verify. 
- `DATABASE_URL` — PostgreSQL connection string. In-memory storage when unset (dev only). 
- `AUTH_HOST` — listen host. Default `0.0.0.0`. 
- `PORT` or `AUTH_PORT` — listen port. Default `4000`. 
- `NODE_ENV` — `production` requires `AUTH_JWT_SECRET`. 

## HTTP API

All bodies are JSON. Errors return `{ "error": { "code", "message" } }`. 

- `GET /health` — returns `{ "status": "ok" }`. No auth. 
- `POST /auth/register` — body `{ email, password, name? }`. Returns `201` with `{ user, accessToken, refreshToken, tokenType, expiresIn }`. Password min 8 chars. Extra fields, including `roles`, are ignored. Default role is `user`. `409` on duplicate email. `400` on invalid input. 
- `POST /auth/login` — body `{ email, password }`. Returns `200` with `{ user, accessToken, refreshToken, tokenType, expiresIn }`. `401` on bad credentials. 
- `POST /auth/refresh` — body `{ refreshToken }`. Returns `200` with new `accessToken` + new `refreshToken`. Rotation. One-time. Reuse revokes family. `401` on invalid/expired/revoked. 
- `POST /auth/logout` — body `{ refreshToken?, all? }`. Revoke refresh token. `all` + Bearer revokes all sessions. 
- `POST /auth/oauth` — generate JWT access + refresh after successful **next-auth** OAuth. Body `{ provider, providerUserId|providerAccountId, email, name, emailVerified }`. `POST` only. Find-or-create + verified-email link. Returns `{ user, accessToken, refreshToken, tokenType, expiresIn }`. NOT a Google/GitHub provider callback. 

- `GET /auth/me` — header `Authorization: Bearer <token>`. Returns `{ user }`. `401` on missing, invalid, expired, or forged token. `GET` also matches `HEAD`. 
- `POST /auth/verify` — body `{ token }`, or use a Bearer header. Returns `{ valid: true, claims }`. `401` on invalid token. Signature, expiry, issuer, audience checks. Re-checks user in store. 
- `POST /auth/authorize` — header `Authorization: Bearer <token>`. Body `{ role?, permission? }`. Returns `{ authorized: true, user }`. `401` on bad token. `403` when the user lacks the role or permission. 

Errors. `400`. `401`. `403`. `404`. `405`. `409`. JSON shape. `404` `not_found`. `405` `method_not_allowed` + `Allow`. `GET, HEAD`. Body size limit. 

## Signing details

- Algorithm `HS256`. `jsonwebtoken` with `algorithms: ["HS256"]`. Token header `{ "alg": "HS256", "typ": "JWT" }`. 
- Claims: `sub`, `email`, `name`, `roles`, `iat`, `exp`, optional `iss`, `aud`. 
- Signature is HS256 over header + payload. Verified by `jsonwebtoken` with an algorithm allowlist. 
- `alg=none` and other algorithms are rejected. Malformed, wrong-issuer, wrong-audience tokens are rejected. 
- Expiry. `exp` required. `exp=0` rejected. Missing `exp` rejected. Expired rejected `token_expired`. `exp` pointer. `nbf` checked. 
- Passwords use bcryptjs. Cost 12. SHA-256 pre-hash avoids the 72-byte bcrypt limit. Unknown emails still run a bcrypt check to keep timing flat. Legacy PBKDF2 hashes verify and upgrade on login. 
- Registration cannot self-assign roles. 

## Authorization model

- Roles on the user. Default `user`. 
- `admin` role grants every permission. `admin` does not grant other roles. 
- Default role permissions in `DEFAULT_ROLE_PERMISSIONS`. `user` gets `workspace:read`, `workspace:write`, `agents:run`, `llm:call`, `context:read`, `context:write`. `admin` adds `users:read`, `users:write`, `auth:admin`. 
- `authorize(roles, { role, permission })`. Both checks apply when both are set. 

## Storage and database

- PostgreSQL when `DATABASE_URL` is set. In-memory adapter otherwise. Tests use in-memory.
- Only refresh-token hashes are stored. Raw refresh tokens are never persisted. Passwords are bcrypt hashes.
- Migrations run on auth-server startup. Ordered `.sql` files in `apps/auth-server/migrations/`. Recorded in `schema_migrations`. Each file runs in one transaction.
- Schema. `users`. `oauth_accounts`. `roles`. `permissions`. `user_roles`. `role_permissions`. `refresh_tokens`. `schema_migrations`.
- `users` has a unique partial index on `lower(email)` when email is present. OAuth-only users can have no email or password hash. `disabled_at` blocks authentication.
- `oauth_accounts` has primary key `(provider, provider_account_id)`. One user can hold many provider identities. Foreign key to users with cascade.
- `roles` and `permissions` are seeded. `user` and `admin` role names are stable. The permission catalog is fixed. The UI cannot create arbitrary permission keys.
- `user_roles` and `role_permissions` are the assignment and grant tables. Changes apply to the next authorization check.
- `refresh_tokens` keyed by SHA-256 `token_hash`. Has `family_id`, `revoked_at`, and self-FK `replaced_by`. Rotation locks the row in a transaction. Replay revokes the family.
- Docker Compose at the repo root runs PostgreSQL bound to loopback with a named volume:

```bash
docker compose up -d postgres
export DATABASE_URL=postgres://harness:harness-dev@localhost:5432/harness_auth
```

- First admin. One-time CLI. It refuses when an admin exists. It prompts for details. The password is never a shell argument:

```bash
cd apps/auth-server
npm run bootstrap:admin
```

## Admin API

All require `auth:admin`. All read current grants from storage.

- `GET /admin/users` - list users.
- `PUT /admin/users/:id/roles` - body `{ roles }`. Refuses to remove the last administrator.
- `PUT /admin/users/:id/disabled` - body `{ disabled }`. Refuses to disable the last administrator.
- `GET /admin/roles` - roles and grants.
- `GET /admin/permissions` - permission catalog.
- `POST /admin/roles` - body `{ name, description }`.
- `PUT /admin/roles/:name` - body `{ description }`.
- `PUT /admin/roles/:name/permissions` - body `{ permissions }`.

## User records

- No plaintext password. `passwordHash` never returned. No secret in error or log.
- Disabled accounts cannot log in or authorize.
- Authorization reads roles and grants from storage. Not only JWT claims. Disabling or a grant change applies to the next request.

## Tests

```bash
cd apps/auth-server
npm test
```

Node test runner. Covers signing, expiry, tamper, algorithm confusion, password hashing, authorization, refresh rotation and reuse, user store persistence, OAuth linking, and full HTTP flows. Focused HTTP edge tests also cover invalid registration bodies, malformed bearer credentials, verify-by-header, logout-all revocation, CORS preflight, and request-size limits.

## Cross-language use

A caller calls `POST /auth/verify` or `POST /auth/authorize`. `apps/llm-server` uses `POST /auth/authorize`. Any client can use the same HTTP API. Share signing secrets to verify tokens independently, or call `/auth/verify`. 
