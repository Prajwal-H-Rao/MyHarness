# Harness UI features

This repository contains the front-end scaffold only. Backend-dependent actions are displayed as pending or local UI state; no service, browser automation, model call, upload, or database write is made.

## Workspace

- Next.js App Router shell with dark and light themes.
- Monaco editor, xterm terminal, file explorer, file-name search, and in-file code search.
- GitHub navigation limited to a sample repository tree.
- Responsive workbench layout and MUI icons.

## Agents and tasks

- Multi-agent panel with editable roles and per-agent provider/model selection.
- Orchestrator preference for task- and complexity-based model selection.
- Task types for coding, research, job applications, and general browser tasks.
- Local run queue and history placeholders; runtime execution is not connected.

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
