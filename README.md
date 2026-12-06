# MyHarness

MyHarness is a monorepo. One git repo. A mix of npm workspaces and Go modules. A Go workspace ties the Go modules together.

## Consolidated docs

- [docs/auth-server.md](docs/auth-server.md) — auth server.
- [docs/harness-backend.md](docs/harness-backend.md) — harness backend.

## Packages

- `apps/harness` — `@myharness/harness`. The MyHarness workbench. A Next.js App Router UI for coding and agent-led tasks. npm workspace. See [apps/harness/features.md](apps/harness/features.md) for the feature inventory and [apps/harness/feature.md](apps/harness/feature.md) for backend capabilities each feature needs.
- `apps/auth-server` — Go. `github.com/Prajwal-H-Rao/MyHarness/apps/auth-server`. A standalone auth server. Token signing (JWT HS256), registration, authorization. Go standard library only. See [apps/auth-server/README.md](apps/auth-server/README.md).
- `apps/llm-server` — Go. `github.com/Prajwal-H-Rao/MyHarness/apps/llm-server`. A standalone LLM backend. All LLM-related API calls, context handling, context connector logic, and local LLM connector logic. Every LLM and context call goes through the auth server. Go standard library only. See [apps/llm-server/README.md](apps/llm-server/README.md).

## Layout

- `apps/` — packages.
- Root `package.json` — npm workspace list and shared scripts.
- `go.work` — Go workspace. Lists `apps/auth-server` and `apps/llm-server`.
- `.github/` — CI workflows and agent guidance.

## Requirements

Node.js 20.9 or newer. Node 22 recommended. Go 1.26 or newer. Both must be installed for full checks.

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
cd apps/auth-server && go run ./cmd/server
```

Check `GET http://localhost:4000/health`.

Run the LLM server. Listens on `:4100`. Reads `AUTH_SERVER_URL`.

```bash
cd apps/llm-server && go run ./cmd/server
```

Check `GET http://localhost:4100/health`.

## Checks

At the repo root:

```bash
npm run test:ci
npm run typecheck
npm run build
```

`test:ci`, `typecheck`, and `build` run the npm workspace (`apps/harness`) and the Go modules (`apps/auth-server`, `apps/llm-server`). Go targets are `test:go`, `typecheck:go`, `build:go`.

## Status

The harness app is a UI prototype. Providers, repositories, terminals, connectors, and agent runs are not connected. Its auth pages are placeholders. The harness app is not wired to the auth server or LLM server yet. See [apps/harness/README.md](apps/harness/README.md). The auth server and LLM server are real, tested services. See [apps/auth-server/README.md](apps/auth-server/README.md) and [apps/llm-server/README.md](apps/llm-server/README.md).
