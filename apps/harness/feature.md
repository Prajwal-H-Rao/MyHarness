# Backend dependencies by feature

The harness package is a frontend prototype. An auth backend exists as `apps/auth-server`. An LLM backend exists as `apps/llm-server`. Other backends are not selected. This document lists service capabilities needed to make the planned features real; the examples below are options, not implementation decisions.

## Feature dependency map

| Feature | UI foundation in this repository | Backend services needed |
| --- | --- | --- |
| Authentication and workspace access | Landing, login/signup forms, Google/GitHub OAuth buttons, temporary `/workspace` gate | Identity service. `apps/auth-server` now provides token signing, registration, and authorization. Still needed: OAuth callbacks, state/CSRF validation, account linking, session lifecycle, and server-side authorization on every workspace/API request. Configure Google and GitHub OAuth applications. Replace the mock gate before storing user data. |
| Repository tree and GitHub navigation | Sample repository tree, local/remote branch indicators, branch selector | GitHub App or OAuth integration; repository/branch/tree/blob APIs; permission checks; server-side token storage and refresh. The requested GitHub UI scope is repository-tree navigation. |
| Editor, files, and search | Monaco editor, sample file contents, file tree, file-name and in-file search | Workspace filesystem or Git-backed workspace service; authorized file read/write/save and diff APIs; search/index service if searching large repositories. Persist changes and return explicit conflict/error states. |
| Terminal and tmux-style sessions | xterm interface and terminal/session UI | Isolated workspace runtime, PTY service over WebSocket or equivalent streaming transport, process/session manager, output buffering, resource limits, command permissions, and cleanup. This must not run arbitrary commands in the web server process. |
| Agents and task orchestration | Agent list, editable roles, instructions, task prompt/type, model selection, orchestrator preference, local run queue/history | Agent orchestration API, task scheduler/queue, execution workers, run-state persistence, streamed events, cancellation/retry handling, and per-workspace authorization. Complexity-based routing needs a policy/model-selection service. |
| Model providers and local endpoints | Provider/model selectors, per-agent local toggle and endpoint field | Provider adapters, model catalog/capability metadata, server-side secret management, usage/limit handling, and endpoint health checks. Keep API keys off the browser. A local model endpoint must be reachable from the chosen runtime or through a controlled local connector. `apps/llm-server` now provides provider-neutral LLM API calls, context handling, context connectors, and local LLM connector logic, all through `apps/auth-server`. |
| Agent instruction files | Per-agent `agent.md` selection held in page memory | Authenticated upload/storage, validation and size limits, access control, and persistence linked to the agent/workspace. |
| Document upload and context | Reference-document and knowledge UI; local selection state | Upload API, object storage, malware/content validation, document parsing and text extraction, metadata/ACL storage, quotas, and lifecycle/deletion handling. Add indexing only for supported formats. |
| Google Docs and Sheets | Google Workspace connector preferences; no manual document or spreadsheet editor | Google OAuth and consent, Drive Picker/Drive API for file selection, Docs API for document edits, and Sheets API for range reads/writes. Prefer the per-file `drive.file` scope where it satisfies the workflow. See [Drive Picker](https://developers.google.com/workspace/drive/picker/guides/overview), [Docs API](https://developers.google.com/workspace/docs/api/how-tos/overview), and [Sheets API](https://developers.google.com/workspace/sheets/api/guides/concepts). |
| MCP integrations | Add/list server name and endpoint UI | MCP client/broker, connection and transport lifecycle, tool discovery/invocation, server credentials, per-user permissions, tool approval policy, timeouts, and audit records. Never treat a displayed endpoint as a connected server. |
| In-harness browser and development preview | Browser modes and URL field; no page navigation or submission | Isolated browser automation service, session lifecycle, controlled navigation/network policy, streaming or screenshot transport, artifact storage, and workspace authorization. Development previews also need a link between the browser session and its workspace runtime. |
| Research and job-application tasks | Task types and browser-oriented task UI | Agent runtime plus browser service, task/application state storage, user-visible progress, permission boundaries, and explicit review/approval before submitting forms or making external changes. |
| Long-term context and behavior recording | Vector database choices and behavior-recording preference | Event/consent service, embedding generation, vector store, metadata/ACL filtering, retrieval API, retention/deletion policy, and tenant isolation. Candidate stores shown by the UI are Qdrant, Pinecone, Weaviate, and pgvector; no choice is made. Recording must remain opt-in. |
| Run history, audit, and observability | Local run/status placeholders | Durable run/event store, structured logs/traces, redaction, audit records for tool and external actions, retention controls, and usage/cost reporting as required. |

## Shared platform capabilities

Several features depend on the same backend foundations:

1. **API boundary:** authenticated APIs for workspaces, repositories, configuration, integrations, and runs. Validate inputs and enforce authorization server-side.
2. **Identity and secrets:** session management, per-user/workspace access control, encrypted provider and connector credentials, and safe secret rotation.
3. **Async execution and events:** job queue/workers for agent tasks, durable run state, and a streaming channel for progress, logs, cancellation, and errors.
4. **Storage:** separate persistence for workspace files, uploaded documents, run events, integration settings, and memory metadata, each with explicit access and retention rules.
5. **Isolation and policy:** sandbox code execution and browser sessions; scope network access; require approval for consequential external actions.

## Integration order

- **Foundation:** identity/session approach is started with `apps/auth-server`. Still choose workspace data model, API boundary, and secret storage.
- **Coding runtime:** connect repository/workspace file operations, terminal sessions, model adapters, run orchestration, and streamed status.
- **External tools:** add GitHub, Google Workspace, MCP, and browser integrations with least-privilege permissions and auditability.
- **Long-term context:** add document processing, embeddings, vector retrieval, and opt-in behavior recording after access controls and retention policies are defined.

Until those services are selected and connected, the UI must continue to label these actions as previews or local state and must not imply that an external action has succeeded.
