# Auth Server

Consolidated documentation for `apps/auth-server`. 

Standalone auth server. **Go 1.26.** Go standard library only. No external runtime module. 

Module: `github.com/Prajwal-H-Rao/MyHarness/apps/auth-server`. 

In the monorepo, auth backend = `apps/auth-server`. It is a Go module, not an npm package. 

## What it does

Three jobs. 

1. **Signing.** Issues signed tokens. Verifies signed tokens. JWT with HS256 (HMAC-SHA256). No external key store. `crypto/hmac`, `crypto/sha256`. 
2. **Registration.** Creates accounts. Hashes passwords with PBKDF2-SHA256. Rejects duplicate emails. Registration cannot self-assign roles. 
3. **Authorization.** Checks roles and permissions. Role-based access control. 

## What it provides

Used by `apps/llm-server` and any caller. Satisfies part of harness feature `Authentication and workspace access`. 

- `apps/auth-server` provides token signing, registration, and authorization. 
- `apps/llm-server` calls `apps/auth-server` `POST /auth/authorize`. 
- `apps/harness` uses next-auth + `apps/auth-server`. `apps/llm-server` uses access tokens. `/workspace` is a temporary browser-session mock, not a security boundary. 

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
- `apps/llm-server` agent endpoints use tokens. Harness `apps/harness` uses next-auth + `POST /auth/oauth`. `apps/llm-server` is not wired to agent runs. Server-side authorization on harness workspace APIs. `/workspace` is a mock. 
- Replace the mock `/workspace` gate before storing user data. 
- Harness session storage. Where to store tokens in browser. 
- Access-token revocation. `logout all`. 
- Secret storage and rotation. `AUTH_JWT_SECRET`. 
- Role assignment. No HTTP endpoint creates `admin`. `admin` must be set out-of-band. 

## Layout

- `cmd/server/main.go` — process entry. Reads env. Starts `net/http`. 
- `internal/auth/jwt.go` — JWT HS256 sign and verify. 
- `internal/auth/password.go` — PBKDF2-SHA256 password hashing. 
- `internal/auth/authorization.go` — roles and permissions. 
- `internal/users/store.go` — user store. In-memory or JSON file. Atomic save. Concurrency safe. 
- `internal/users/roles.go` — lenient role parsing. 
- `internal/httpapi/server.go` — HTTP routes. 
- `internal/httpapi/helpers.go` — JSON, Bearer, error helpers. `only`, `jsonNotFound`. 

## Run

```bash
cd apps/auth-server
go run ./cmd/server
```

Default port `4000`. Set `PORT`. Build `go build ./cmd/server`. 

## Configuration

Environment variables. 

- `AUTH_JWT_SECRET` — HMAC signing secret. Required in production. A development default is used otherwise with a warning. 
- `AUTH_TOKEN_TTL_SECONDS` — access token lifetime. Default `3600`. 
- `AUTH_REFRESH_TOKEN_TTL_SECONDS` — refresh token lifetime. Default `86400`. 
- `AUTH_OAUTH_SECRET` — required shared secret. Require `X-OAuth-Secret`. Only the next-auth server should call `/auth/oauth`. 
- `AUTH_CORS_ORIGIN` — CORS origin for browser calls. Default `http://localhost:3000`. 
- `AUTH_JWT_ISSUER` — optional `iss` claim and required issuer on verify. 
- `AUTH_JWT_AUDIENCE` — optional `aud` claim and required audience on verify. 
- `AUTH_USER_STORE_PATH` — optional JSON file for user persistence. In-memory when unset. 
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

- Algorithm `HS256`. Token header `{ "alg": "HS256", "typ": "JWT" }`. 
- Claims: `sub`, `email`, `name`, `roles`, `iat`, `exp`, optional `iss`, `aud`. 
- Signature is `base64url(HMAC-SHA256(header + "." + payload, secret))`. Constant-time compare on verify. 
- `alg=none` and other algorithms are rejected. Malformed, wrong-issuer, wrong-audience tokens are rejected. 
- Expiry. `exp` required. `exp=0` rejected. Missing `exp` rejected. Expired rejected `token_expired`. `exp` pointer. `nbf` checked. 
- Passwords use PBKDF2-SHA256. 600,000 iterations. Random 16-byte salt. 32-byte key. Constant-time compare. Unknown emails still run a hash check to keep timing flat. 
- Registration cannot self-assign roles. 

## Authorization model

- Roles on the user. Default `user`. 
- `admin` role grants every permission. `admin` does not grant other roles. 
- Default role permissions in `auth.DefaultRolePermissions`. `user` gets `workspace:read`, `workspace:write`, `agents:run`, `llm:call`, `context:read`, `context:write`. `admin` adds `users:read`, `users:write`, `auth:admin`. 
- `auth.Authorize(roles, Requirement{Role, Permission})`. Both checks apply when both are set. 

## User store

- `users.Store`. `sync.RWMutex`. `Load`. `Save`. 
- In-memory when no `AUTH_USER_STORE_PATH`. JSON file otherwise. `AUTH_USER_STORE_PATH`. 
- `os.MkdirAll`. Unique tmp. `os.Rename`. Atomic. `0600`. 
- Concurrency safe. No lost users. Lock order safe. 
- `Load`. Missing file starts empty. `[]` empty. `null` empty. Skips null. Normalizes email. Rejects invalid email. Rejects empty `id`. Rejects empty `passwordHash`. Keeps first duplicate id. Keeps first duplicate email. Defaults empty `roles` to `user`. `users.parseRoles`. Lenient roles. Trim + lowercase. Drop empty + unknown. `roles` wrong type not fatal. 
- No plaintext password. `passwordHash` never returned. No secret in error or log. 

## Tests

```bash
cd apps/auth-server
go test ./...
```

Standard `testing`. Covers signing, expiry, tamper, algorithm confusion, password hashing, authorization, user store persistence, full HTTP flows. 

## Cross-language use

A caller calls `POST /auth/verify` or `POST /auth/authorize`. `apps/llm-server` uses `POST /auth/authorize`. A non-Go caller can use the same HTTP API. Share signing secrets to verify tokens independently, or call `/auth/verify`. 
