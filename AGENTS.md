# MyHarness monorepo

This repo is a monorepo. One git repo. No commits; the user commits.

npm workspace under `apps/harness`. Go modules under `apps/auth-server` and `apps/llm-server`. Go workspace `go.work`.

## Packages

- `apps/harness` (`@myharness/harness`) — Next.js workbench. Its own `AGENTS.md` adds Next.js rules.
- `apps/auth-server` — Go. `github.com/Prajwal-H-Rao/MyHarness/apps/auth-server`. Token signing, registration, authorization. Standard library only.
- `apps/llm-server` — Go. `github.com/Prajwal-H-Rao/MyHarness/apps/llm-server`. LLM API calls, context handling, context connectors, local LLM connector. Standard library only. All LLM and context calls go through the auth server.

## Checks

Run from the repo root. `npm run test:ci`, `npm run typecheck`, `npm run build`. Each runs the npm workspace and Go modules. Go targets `test:go`, `typecheck:go`, `build:go`.

## Consolidated docs

`docs/auth-server.md`. `docs/harness-backend.md`.

## Guidelines

Read `.github/copilot-instructions.md`, `Antislop.md`, and relevant `.github/skills/`. Keep source files under 300 lines. Add docs and tests. STE100 language. Keep changes inside the package that owns them. No commits.
