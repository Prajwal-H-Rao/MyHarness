# apps/llm-server

Standalone LLM backend. **Go.** Go standard library only. 

Module: `github.com/Prajwal-H-Rao/MyHarness/apps/llm-server`. 

Handles four things. 

1. **All LLM-related API calls.** Chat. Embeddings. Provider-neutral. Model API keys stay server-side, off the browser. 
2. **Context handling.** Retrieved context items are assembled into model messages. 
3. **Context connector logic.** A `Connector` contract. A registry. A built-in local-document connector. External sources (Google Workspace, MCP, vector stores, memory) plug in by implementing `Connector`. 
4. **Local LLM connector logic.** Connect to a local OpenAI-compatible model endpoint. 

**Every LLM and context call goes through the auth server.** The `authclient` middleware calls `apps/auth-server` `POST /auth/authorize`. A caller needs a valid token and permission `llm:call`. `/health` is public. 

## Layout

- `cmd/server/main.go` — process entry. Reads env. Builds providers + connectors. Starts `net/http`. 
- `internal/llm/provider.go` — `Provider` interface. `Chat`, `Embeddings`. 
- `internal/llm/openai_compatible.go` — `OpenAICompatible`. Talks to any OpenAI-compatible API. Keeps key server-side. 
- `internal/llm/local.go` — `LocalLLMProvider`. Local LLM connector. Ollama, LM Studio, vLLM, llama.cpp. 
- `internal/contextconn/connector.go` — `Connector` contract. 
- `internal/contextconn/registry.go` — connector registry. 
- `internal/contextconn/local_document.go` — built-in reference-document connector. 
- `internal/contextconn/builder.go` — context handling. Assembles messages. 
- `internal/authclient/middleware.go` — auth through the auth server. 
- `internal/httpapi/server.go`, `handlers.go` — HTTP routes. 

## Run

Start the auth server first on `:4000`. 

```bash
cd apps/auth-server && go run ./cmd/server
```

Start the LLM server. Listens on `:4100`. 

```bash
cd apps/llm-server && go run ./cmd/server
```

## Configuration

- `AUTH_SERVER_URL` — auth server root. Default `http://localhost:4000`. 
- `AUTH_REQUIRED_PERMISSION` — permission required. Default `llm:call`. 
- `LOCAL_LLM_BASE_URL` — local model root. Default `http://localhost:11434/v1` (Ollama). LM Studio `http://localhost:1234/v1`. vLLM `http://localhost:8000/v1`. 
- `LOCAL_LLM_API_KEY` — optional local key. 
- `REMOTE_LLM_BASE_URL` — optional remote OpenAI-compatible root. Adds provider `remote`. 
- `REMOTE_LLM_API_KEY` — optional remote key. Kept server-side. 
- `DEFAULT_PROVIDER` — `local` (default) or `remote`. 
- `LLM_HOST`, `PORT` / `LLM_PORT` — listen. Default `0.0.0.0:4100`. 

## HTTP API

All bodies are JSON. Protected routes need `Authorization: Bearer <token>`. The auth server checks it. Errors return `{ "error": { "code", "message" } }`. 

- `GET /health` — public. `{ "status": "ok" }`. 
- `POST /llm/chat` — body `{ provider?, model, messages, temperature?, maxTokens?, systemPrompt?, context?, connectors?, connectorQuery? }`. `messages` is `[{role, content}]`. `context` adds explicit `ContextItem`. `connectors` names registered connectors to resolve. `connectorQuery` filters connector results. Returns `{ model, provider, content, stopReason, usage }`. `400` bad input. `502` provider error. 
- `POST /llm/embeddings` — body `{ provider?, model, inputs }`. Returns `{ model, provider, embeddings }`. 
- `GET /llm/providers` — list providers. 
- `POST /context/resolve` — body `{ connector, query }`. Returns `{ items }`.
- `POST /agent/chat` — agent endpoint. Same body as `/llm/chat`. Requires access token + `agents:run`.
- `POST /agent/run` — agent endpoint. Same body as `/llm/chat`. Requires access token + `agents:run`. 
- `GET /context/connectors` — list connector names. 

## Context connectors

`Connector` is `Name() + Resolve(ctx, ConnectorQuery)`. Register with `Registry.Register`. 

Built-in `documents` `LocalDocumentConnector`. 

`ContextItem` is `{ source, content, metadata? }`. `BuildMessages(systemPrompt, items, userMessages)` injects context as a system message. 

Not connected here: Google Workspace Docs/Sheets, MCP, vector stores, memory, file upload. `features.md` lists these. Implement `Connector` to add them. No external backend is bundled. 

## Local LLM connector

`LocalLLMProvider` sends OpenAI-shaped requests to a local server. `POST {base}/chat/completions`, `POST {base}/embeddings`. No key required by default. The endpoint must be reachable from this runtime. `features.md`: per-agent local-model override; local endpoint reachable from the chosen runtime. 

## No model provider selected

No vendor is bundled. Remote works only if you set `REMOTE_LLM_BASE_URL`. Local works only if a local server runs. Nothing claims a model call succeeded without a connected provider. 

## Tests

```bash
go test ./...
```

Standard `testing`. `httptest`. Covers provider HTTP, context building, registry, auth middleware, full server flows. 
