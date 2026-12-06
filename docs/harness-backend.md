# Harness Backend

Consolidated documentation for the harness backend. 

## Current state

The harness package `apps/harness` is a **frontend prototype**. No harness backend package is selected beyond the standalone backends below. 

- `apps/harness` (`@myharness/harness`) — Next.js UI. UI-only. Providers, repositories, OAuth, terminals, connectors, agent runs are not connected. Local UI state + sample data. 
- `apps/auth-server` — Go. `github.com/Prajwal-H-Rao/MyHarness/apps/auth-server`. Token signing, registration, authorization. See [auth-server.md](./auth-server.md). 
- `apps/llm-server` — Go. `github.com/Prajwal-H-Rao/MyHarness/apps/llm-server`. LLM API calls, context handling, context connectors, local LLM connector. All through `apps/auth-server`. 

OAuth uses next-auth + `apps/auth-server`. `apps/llm-server` is not wired to agent runs. `/workspace` is a mock. 

features.md is UI feature inventory. `apps/harness/features.md`. Harness backend requirements are below. 

## Source features

Backend capabilities needed to make planned harness features real. The examples are options, not implementation decisions. 

Original table location `apps/harness/feature.md`. Consolidated here. 

## Feature dependency map

| Feature | UI foundation | Backend services needed | Status |
| --- | --- | --- | --- |
| Authentication and workspace access | Landing, login/signup forms, Google/GitHub OAuth buttons, temporary `/workspace` gate | Identity service. `apps/auth-server` provides token signing, registration, authorization, `POST /auth/oauth`, JWT access + refresh + rotation + revocation. OAuth provider + state/CSRF done by next-auth. Still needed: Google+GitHub OAuth app credentials, harness session storage, server-side authorization on harness workspace/API requests, replace mock gate. | `apps/auth-server`. `apps/auth-server`. next-auth. |
| Repository tree and GitHub navigation | Sample repository tree, local/remote branch indicators, branch selector | GitHub App or OAuth; repository/branch/tree/blob APIs; permission checks; server-side token storage + refresh. GitHub UI scope = repository-tree navigation. | Not connected. |
| Editor, files, and search | Monaco, sample contents, file tree, file-name + in-file search | Workspace filesystem or Git-backed workspace; authorized file read/write/save + diff APIs; search/index service. Persist changes. Explicit conflict/error. | Not connected. |
| Terminal and tmux-style sessions | xterm, session UI | Isolated workspace runtime; PTY over WebSocket; process/session manager; output buffering; resource limits; command permissions; cleanup. Not arbitrary commands in web server. | Not connected. |
| Agents and task orchestration | Agent list, roles, instructions, task prompt/type, model selection, orchestrator preference, local run queue/history | Agent orchestration API; task scheduler/queue; execution workers; run-state persistence; streamed events; cancellation/retry; per-workspace authorization. Complexity routing needs policy/model-selection. | Not connected. |
| Model providers and local endpoints | Provider/model selectors, per-agent local toggle + endpoint | Provider adapters; model catalog; server-side secret management; usage/limit; endpoint health. Keep API keys off browser. Local endpoint reachable from runtime or controlled local connector. `apps/llm-server` provides provider-neutral LLM APIs, context handling, context connectors, local LLM connector, all through `apps/auth-server`. | `apps/llm-server`. not wired to agent runs. |
| Agent instruction files | Per-agent `agent.md` page memory | Authenticated upload/storage; validation + size limits; access control; persistence linked to agent/workspace. | Not connected. |
| Document upload and context | Reference-document + knowledge UI; local selection | Upload API; object storage; malware/content validation; parsing/text extraction; metadata/ACL; quotas; lifecycle/deletion; indexing for supported formats. | Not connected. `apps/llm-server` context connector contract. |
| Google Docs and Sheets | Google Workspace connector preferences; no manual editor | Google OAuth + consent; Drive Picker/Drive API; Docs API; Sheets API. Per-file `drive.file`. | Not connected. |
| MCP integrations | Add/list server name + endpoint UI | MCP client/broker; transport lifecycle; tool discovery/invocation; server credentials; per-user permissions; tool approval; timeouts; audit. Displayed endpoint != connected. | Not connected. `apps/llm-server` `Connector`. |
| In-harness browser + dev preview | Browser modes + URL field; no navigation/submission | Isolated browser automation; session lifecycle; controlled navigation/network; streaming/screenshot; artifact storage; workspace authorization. Dev preview links browser session + workspace runtime. | Not connected. |
| Research + job-application tasks | Task types + browser task UI | Agent runtime + browser service; task/application state; user-visible progress; permission boundaries; explicit review/approval before external changes. | Not connected. |
| Long-term context + behavior recording | Vector DB choices + behavior-recording toggle | Event/consent; embeddings; vector store; metadata/ACL filtering; retrieval API; retention/deletion; tenant isolation. Qdrant, Pinecone, Weaviate, pgvector. Recording opt-in. | Not connected. `apps/llm-server` embeddings + `Connector`. |
| Run history, audit, observability | Local run/status placeholders | Durable run/event store; structured logs/traces; redaction; audit for tool + external actions; retention; usage/cost. | Not connected. |

## Shared platform capabilities

1. **API boundary.** Authenticated APIs for workspaces, repositories, configuration, integrations, runs. Validate inputs. Enforce authorization server-side. 
2. **Identity and secrets.** Session management. Per-user/workspace access control. Encrypted provider + connector credentials. Secret rotation. `apps/auth-server`. 
3. **Async execution and events.** Job queue/workers. Durable run state. Streaming progress/logs/cancellation/errors. 
4. **Storage.** Separate persistence for workspace files, uploaded documents, run events, integration settings, memory metadata. Explicit access + retention. 
5. **Isolation and policy.** Sandbox code execution + browser sessions. Scope network. Require approval for consequential external actions. 

## Integration order

- **Foundation.** Identity/session started with `apps/auth-server`. LLM backend started with `apps/llm-server`. Still choose workspace data model, API boundary, secret storage. 
- **Coding runtime.** Connect repository/workspace file ops, terminal sessions, model adapters, run orchestration, streamed status. 
- **External tools.** Add GitHub, Google Workspace, MCP, browser. Least-privilege. Auditability. 
- **Long-term context.** Document processing, embeddings, vector retrieval, opt-in behavior recording after access controls + retention. 

## Honesty rule

Until services are selected and connected, the UI labels actions as previews or local state. It does not imply an external action succeeded. The auth server and LLM server are real tested services. OAuth uses next-auth + `apps/auth-server`. `apps/llm-server` is not wired to agent runs. 

## LLM backend detail

See `apps/llm-server/README.md`. 

- **All LLM API calls.** `POST /llm/chat`. `POST /llm/embeddings`. `GET /llm/providers`. 
- **Context handling.** Context items assembled into model messages. 
- **Context connector logic.** `Connector`. Registry. `LocalDocumentConnector`. `POST /context/resolve`. `GET /context/connectors`. 
- **Local LLM connector.** `LocalLLMProvider`. OpenAI-compatible local endpoint. Ollama/LM Studio/vLLM. `LOCAL_LLM_BASE_URL`. 
- **Through auth.** `authclient` calls `apps/auth-server` `POST /auth/authorize`. Permission `llm:call`. 
- No model provider bundled. No external Go module. 

## Checks

Root `npm run test:ci`, `npm run typecheck`, `npm run build`. Go `test:go`, `typecheck:go`, `build:go`. 
