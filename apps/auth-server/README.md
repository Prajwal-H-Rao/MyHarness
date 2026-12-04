# apps/auth-server

Standalone auth server. **Go.** Go standard library only. No external runtime module. 

Module: `github.com/Prajwal-H-Rao/MyHarness/apps/auth-server`. 

It does three jobs. 

1. **Signing.** Issues signed tokens. Verifies signed tokens. JWT with HS256 (HMAC-SHA256). No external key store. `crypto/hmac`, `crypto/sha256`. 
2. **Registration.** Creates accounts. Hashes passwords with PBKDF2-SHA256. Rejects duplicate emails. Registration cannot self-assign roles. 
3. **Authorization.** Checks roles and permissions. Role-based access control. 

## Layout

- `cmd/server/main.go` — process entry. Reads env. Starts `net/http`. 
- `internal/auth/jwt.go` — JWT HS256 sign and verify. 
- `internal/auth/password.go` — PBKDF2-SHA256 password hashing. 
- `internal/auth/authorization.go` — roles and permissions. 
- `internal/users/store.go` — user store. In-memory or JSON file. Atomic save. 
- `internal/httpapi/server.go` — HTTP routes. 
- `internal/httpapi/helpers.go` — JSON, Bearer, error helpers. 

## Run

```bash
go run ./cmd/server
```

Default port `4000`. Set `PORT`. 

```bash
go build ./cmd/server
```

## Configuration

Environment variables. 

- `AUTH_JWT_SECRET` — HMAC signing secret. Required in production. A development default is used otherwise with a warning. 
- `AUTH_TOKEN_TTL_SECONDS` — access token lifetime. Default `3600`. 
- `AUTH_JWT_ISSUER` — optional `iss` claim and required issuer on verify. 
- `AUTH_JWT_AUDIENCE` — optional `aud` claim and required audience on verify. 
- `AUTH_USER_STORE_PATH` — optional JSON file for user persistence. In-memory when unset. 
- `AUTH_HOST` — listen host. Default `0.0.0.0`. 
- `PORT` or `AUTH_PORT` — listen port. Default `4000`. 
- `NODE_ENV` — `production` requires `AUTH_JWT_SECRET`. 

## HTTP API

All bodies are JSON. Errors return `{ "error": { "code", "message" } }`. 

- `GET /health` — returns `{ "status": "ok" }`. No auth. 
- `POST /auth/register` — body `{ email, password, name? }`. Returns `201` with `{ user, accessToken, tokenType, expiresIn }`. Password min 8 chars. Extra fields, including `roles`, are ignored. Default role is `user`. `409` on duplicate email. `400` on invalid input. 
- `POST /auth/login` — body `{ email, password }`. Returns `200` with `{ user, accessToken, tokenType, expiresIn }`. `401` on bad credentials. 
- `GET /auth/me` — header `Authorization: Bearer <token>`. Returns `{ user }`. `401` on missing, invalid, expired, or forged token. 
- `POST /auth/verify` — body `{ token }`, or use a Bearer header. Returns `{ valid: true, claims }`. `401` on invalid token. Signature, expiry, issuer, audience checks. 
- `POST /auth/authorize` — header `Authorization: Bearer <token>`. Body `{ role?, permission? }`. Returns `{ authorized: true, user }`. `401` on bad token. `403` when the user lacks the role or permission. 

## Signing details

- Algorithm `HS256`. Token header `{ "alg": "HS256", "typ": "JWT" }`. 
- Claims: `sub`, `email`, `name`, `roles`, `iat`, `exp`, optional `iss`, `aud`. 
- Signature is `base64url(HMAC-SHA256(header + "." + payload, secret))`. Constant-time compare on verify. 
- `alg=none` and other algorithms are rejected. Expired, not-yet-valid, malformed, wrong-issuer, wrong-audience tokens are rejected. 
- Passwords use PBKDF2-SHA256. 600,000 iterations. Random 16-byte salt. 32-byte key. Constant-time compare. Unknown emails still run a hash check to keep timing flat. 

## Authorization model

- Roles on the user. Default `user`. 
- `admin` role grants every permission. 
- Default role permissions in `auth.DefaultRolePermissions`. `user` gets `workspace:read`, `workspace:write`, `agents:run`, `llm:call`, `context:read`, `context:write`. `admin` adds `users:read`, `users:write`, `auth:admin`. 
- `auth.Authorize(roles, Requirement{Role, Permission})`. Both checks apply when both are set. 

## Tests

```bash
go test ./...
```

Standard `testing`. Covers signing, expiry, tamper, algorithm confusion, password hashing, authorization, user store persistence, full HTTP flows. 

## Cross-language use

A Go service calls `POST /auth/verify` or `POST /auth/authorize`. The `apps/llm-server` Go service uses `POST /auth/authorize`. A non-Go caller can use the same HTTP API. A Go service can import `internal/auth` only inside this module; share signing secrets to verify tokens independently, or call `/auth/verify`. 
