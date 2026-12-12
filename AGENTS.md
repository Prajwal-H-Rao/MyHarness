# MyHarness monorepo

This repo is a monorepo. One git repo. No commits; the user commits.

npm workspaces under `apps/`. `apps/harness`, `apps/auth-server`, `apps/llm-server`.

## Packages

- `apps/harness` (`@myharness/harness`) — Next.js workbench. Its own `AGENTS.md` adds Next.js rules.
- `apps/auth-server` (`@myharness/auth-server`) — Node.js + Express + TypeScript. Token signing, registration, authorization, refresh. bcryptjs. 
- `apps/llm-server` (`@myharness/llm-server`) — Node.js + Express + TypeScript. LLM API calls, context handling, context connectors, local LLM connector. All LLM and context calls go through the auth server.

## Checks

Run from the repo root. `npm run test:ci`, `npm run typecheck`, `npm run build`. Each runs every npm workspace.

## Consolidated docs

`docs/auth-server.md`. `docs/harness-backend.md`.

## Guidelines

Read `.github/copilot-instructions.md`, `Antislop.md`, and relevant `.github/skills/`. Keep source files under 300 lines. Add docs and tests. STE100 language. Keep changes inside the package that owns them. No commits.
