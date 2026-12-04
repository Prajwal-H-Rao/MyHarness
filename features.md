# Harness UI features

This repository contains the front-end scaffold only. Backend-dependent actions are displayed as pending or local UI state; no service, browser automation, model call, upload, or database write is made.
Jest overwrites `test-report.html` after every run, and GitHub Actions publishes that report as a workflow artifact.

## Workspace

- Next.js App Router shell with dark and light themes.
- Monaco editor, xterm terminal, file explorer, file-name search, and in-file code search.
- Terminal session tabs as a UI foundation for future tmux-style views.
- GitHub navigation limited to a sample repository tree, with local/remote branch indicators and a branch selector.
- Responsive workbench layout and MUI icons.
- Tablet screens use separate Workspace, Files & tools, and Agents views.
- A provider-neutral hub mark pairs warm neutral surfaces with green primary controls and orange run actions or warnings.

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
- Vector database settings for Qdrant, Pinecone, Weaviate, and pgvector.
- Behavior-recording preference toggle.
- Document processing, embedding, memory retrieval, and persistence require a backend.

## MCP

- Add and list MCP server names and endpoints.
- Saved server entries remain labeled “Not connected”; tool discovery and invocation require a backend MCP client.

## Agent coding guidance

Project-specific skills for concise implementation, UI design, and agentic interface patterns live in `.github/skills/`. Shared instructions are in `.github/copilot-instructions.md`.
