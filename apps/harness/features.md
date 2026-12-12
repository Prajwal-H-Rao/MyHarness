# Harness UI features

This package is the front-end scaffold. Backend-dependent actions are shown as pending or local UI state; no browser automation, model call, upload, or database write is made. Separate backends exist: `apps/auth-server` (Express auth) and `apps/llm-server` (Express LLM + context). OAuth uses next-auth + `apps/auth-server`. `apps/llm-server` is not wired to agent runs. `/workspace` is a mock.
Jest overwrites `test-report.html` after every run, and GitHub Actions publishes that report as a workflow artifact.

## Workspace

- Light-by-default Next.js App Router shell with dark and light themes.
- Monaco editor, xterm terminal, file explorer, file-name search, and in-file code search.
- Terminal session tabs as a UI foundation for future tmux-style views.
- GitHub navigation limited to a sample repository tree, with local/remote branch indicators and a branch selector.
- Responsive workbench layout and MUI icons.
- Tablet screens use separate Workspace, Files & tools, and Agents views.
- A provider-neutral hub mark pairs warm neutral surfaces with green primary controls; light-theme runs use green actions and dark-theme runs use orange actions.

## Public and auth pages

- The light-themed landing page at `/` uses a subtle animated background and links to login, signup, and the workspace preview.
- Login and signup pages use light theme only and include email/password forms and Google/GitHub OAuth entry points with distinct, translucent provider styling.
- OAuth uses next-auth. On success, next-auth passes a verified profile to `apps/auth-server` `POST /auth/oauth`, which issues JWT access + refresh. Normal login/register call `apps/auth-server`. Real signing, registration, authorization, JWT access + refresh live in `apps/auth-server`.
- `/workspace` shows a temporary browser-session gate before the workbench. This is not a security boundary.
- TODO: Replace the mock workspace gate with server-enforced authentication and authorization before connecting real user data. `apps/auth-server`.
- The existing workbench is available at `/workspace` after mock access is granted.

## Agents and tasks

- Multi-agent panel with editable roles and per-agent provider/model selection.
- Per-agent `agent.md` upload, loaded into in-memory UI state for that agent.
- Per-agent local-model override with an editable endpoint kept in UI state only.
- Orchestrator preference for task- and complexity-based model selection.
- Task types for coding, research, job applications, and general browser tasks.
- A task prompt field for the desired outcome.
- Local agent run queue and history placeholders.
- Provider, model, and orchestration controls are not connected to model APIs.

## Browser

- In-harness browser surface with development preview, task browser, and job application modes.
- Address field records the requested destination but does not load or submit pages.
- Connect an isolated browser runtime to provide real browsing and development previews.

## Documents, context, and memory

- Select multiple reference documents and show their names in the current page session.
- Google Workspace connector exposes local agent-edit preferences for Docs and Sheets; it does not provide manual document or spreadsheet editors.
- Connector documentation covers the Drive Picker, Docs API, Sheets API, and recommended per-file `drive.file` authorization scope.
- Vector database settings for Qdrant, Pinecone, Weaviate, and pgvector.
- Behavior-recording preference toggle.
- Google sign-in, Drive selection, agent access, document/sheet edits, document processing, embeddings, memory retrieval, and persistence require a backend.

### Google Workspace API notes

- Use the [Google Drive Picker](https://developers.google.com/workspace/drive/picker/guides/overview) to let users select specific files for future agent tasks instead of requesting broad Drive access.
- The [Docs API](https://developers.google.com/workspace/docs/api/how-tos/overview) lets an agent edit document structure through methods such as [`documents.batchUpdate`](https://developers.google.com/workspace/docs/api/reference/rest/v1/documents/batchUpdate).
- The [Sheets API](https://developers.google.com/workspace/sheets/api/guides/concepts) lets an agent read or write spreadsheet ranges through methods such as [`spreadsheets.values.batchUpdate`](https://developers.google.com/workspace/sheets/api/reference/rest/v4/spreadsheets.values/batchUpdate).
- Both APIs document [`drive.file`](https://developers.google.com/workspace/docs/api/auth) as a recommended, per-file scope. OAuth consent, Google Cloud project setup, and file operations are not implemented in this UI-only repository.
- This connector preview does not include manual editors, file selection, `.xlsx` import/export, formula calculation, OAuth, or API calls.

## MCP

- Add and list MCP server names and endpoints.
- Saved server entries remain labeled “Not connected”; tool discovery and invocation require a backend MCP client.

## Agent coding guidance

Project-specific skills for concise implementation, UI design, and agentic interface patterns live in `../../.github/skills/`. Shared instructions are in `../../.github/copilot-instructions.md`.
