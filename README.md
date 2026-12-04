# MyHarness

Next.js UI scaffold for a multi-agent coding workbench. The repository is UI-only; repository access, terminal processes, model routing, and agent execution need a backend runtime.

## Run locally

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Checks

```bash
npm run test:ci
npm run typecheck
npm run build
```

GitHub Actions runs those checks on pushes and pull requests.
Each Jest run overwrites `test-report.html`; CI uploads it as the `jest-html-report` artifact.

## Structure

- `src/app/` — Next.js entry point and design tokens.
- `src/features/` — explorer, search, editor, terminal, agents, GitHub tree, and workspace modules.
- `src/app/styles/` — token, chrome, feature, and responsive styles, each kept under 300 lines.
- Each feature owns its `types/` directory.
- `.github/skills/` — project-specific agent guidance.

The editor uses Monaco, the terminal uses xterm.js, controls use `@prajwalrao/me-wi`, and icons use MUI. Agent/provider selections and run history are local UI state only.
Per-agent `agent.md` selections are read into memory for the current page session.
