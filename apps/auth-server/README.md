# apps/auth-server

Auth server. **Node.js + Express 5. TypeScript.** 

Token signing (JWT HS256), registration, authorization, refresh tokens. Passwords use bcryptjs. Storage: PostgreSQL when `DATABASE_URL` is set, in-memory otherwise. 

Package `@myharness/auth-server`. 

Run `cd apps/auth-server && npm run dev`. Listens on `:4000`. Start the database with `docker compose up -d postgres` at the repo root. First admin: `npm run bootstrap:admin`. 

**Consolidated documentation:** [docs/auth-server.md](../../docs/auth-server.md). 

Tests `npm test`. 
