# MyHarness

MyHarness is a monorepo. One git repo. npm workspaces manage every package.

## Consolidated docs

- [docs/auth-server.md](docs/auth-server.md) — auth server.
- [docs/harness-backend.md](docs/harness-backend.md) — harness backend.

## Packages

- `apps/harness` — `@myharness/harness`. The MyHarness workbench. A Next.js App Router UI for coding and agent-led tasks. npm workspace. See [apps/harness/features.md](apps/harness/features.md) for the feature inventory and [apps/harness/feature.md](apps/harness/feature.md) for backend capabilities each feature needs.
- `apps/auth-server` — `@myharness/auth-server`. Node.js + Express + TypeScript. Token signing (JWT HS256), registration, authorization, refresh tokens. bcryptjs passwords. See [docs/auth-server.md](docs/auth-server.md).
- `apps/llm-server` — `@myharness/llm-server`. Node.js + Express + TypeScript. All LLM API calls, context handling, context connectors, local LLM connector. Every LLM and context call goes through the auth server. See [docs/harness-backend.md](docs/harness-backend.md).

## Layout

- `apps/` — packages.
- Root `package.json` — npm workspace list and shared scripts.
- `.github/` — CI workflows and agent guidance.

## Local services

PostgreSQL for the auth server:

```bash
docker compose up -d postgres
```

Then set `DATABASE_URL` in `apps/auth-server/.env`. See `docker-compose.yml`.

## Requirements

Node.js 20.9 or newer. Node 22 recommended.

## Run locally

```bash
npm install
```

Run the harness app:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

Run the auth server. Listens on `:4000`.

```bash
npm run dev --workspace @myharness/auth-server
```

Check `GET http://localhost:4000/health`.

Run the LLM server. Listens on `:4100`. Reads `AUTH_SERVER_URL`.

```bash
npm run dev --workspace @myharness/llm-server
```

Check `GET http://localhost:4100/health`.

## Checks

At the repo root:

```bash
npm run test:ci
npm run typecheck
npm run build
```

`test:ci`, `typecheck`, and `build` run every npm workspace: `apps/harness`, `apps/auth-server`, `apps/llm-server`.

## Status

The harness app is a UI prototype. Providers, repositories, terminals, connectors, and agent runs are not connected. Its auth pages are placeholders. The harness app is not wired to the auth server or LLM server yet. See [apps/harness/README.md](apps/harness/README.md). The auth server and LLM server are real, tested services. See [apps/auth-server/README.md](apps/auth-server/README.md) and [apps/llm-server/README.md](apps/llm-server/README.md).
