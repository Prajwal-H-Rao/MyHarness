# @myharness/harness

This package is the MyHarness workbench. It is a UI-only Next.js app for coding and broader agent-led tasks. This app has no selected backend for providers, repositories, OAuth, terminals, connectors, or agent runs. Those services are not connected. Interactive previews use local browser state and sample data.

## Planned feature set

- **Coding workspace:** Monaco editor, file tree, file-name and in-file search, xterm terminal interface, and GitHub repository-tree navigation with branch selection.
- **Multi-agent runs:** configurable agents, roles and per-agent provider/model selection, optional local model endpoint, `agent.md` instructions, task prompts, and an orchestrator preference for task type and complexity.
- **Run views:** local run queue/history UI and terminal sessions intended to grow into tmux-style views.
- **Browser and general tasks:** UI foundations for development previews, research, and job-application workflows. The address field does not navigate or submit pages.
- **Documents and knowledge:** reference-document selection, agent instruction upload, Google Workspace connector preferences, vector database options, and an opt-in behavior-recording control. Agents are intended to work with Docs and Sheets through APIs rather than manual editors.
- **Integrations:** MCP server configuration UI, Google Workspace connector UI, and a sample GitHub tree. No connector currently calls an external service.
- **Public pages:** light landing page, login/signup forms, Google/GitHub OAuth entry points, and light-only auth pages.
- **Responsive interface:** light/dark workbench themes, tablet-specific workspace views, and narrow-screen layouts.

See [features.md](./features.md) for the UI feature inventory and [feature.md](./feature.md) for the backend service capabilities each feature will need.

## Current limitations

This package is a frontend prototype. It does not call model APIs, execute terminal commands, load a real repository, browse websites, upload/process documents, connect MCP servers, or persist run or memory data. Auth uses next-auth + `apps/auth-server`. Normal register/login issue JWT access + refresh stored in cookies. OAuth uses next-auth. Provider and endpoint fields are local UI state. `/workspace` requires a next-auth session and `workspace:read`, checked on the server. Admin access lives at `/admin/access`. A standalone auth server lives in `apps/auth-server`.

## Run locally

Requires Node.js 20.9 or newer.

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

GitHub Actions runs these checks on pushes and pull requests. Jest overwrites `test-report.html` on each run; CI uploads it as the `jest-html-report` artifact.

## Project structure

- `src/app/` — Next.js App Router routes, global styles, and design tokens.
- `src/features/<feature>/` — isolated UI modules for agents, auth, browser, connectors, editor, explorer, GitHub, knowledge, MCP, search, terminal, and workspace.
- `src/features/<feature>/types/` — feature-owned types where needed.
- `src/app/styles/` — theme, feature, and responsive styles.
- `../../.github/skills/` — project-specific agent guidance.

The UI uses `@prajwalrao/me-wi` components, MUI icons, Monaco, and xterm.js. Backend and provider choices are intentionally open; see [feature.md](./feature.md) before planning integrations. Auth backend is `apps/auth-server`.
