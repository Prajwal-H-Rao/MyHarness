# Backend dependencies by feature

Consolidated into **[docs/harness-backend.md](../../docs/harness-backend.md)**. 

The harness package is a frontend prototype. `apps/auth-server` (Express auth) and `apps/llm-server` (Express LLM + context) exist. Other backends are not selected. OAuth uses next-auth + `apps/auth-server`. `apps/llm-server` is not wired to agent runs. `/workspace` is a mock. 

Auth server consolidated docs: [docs/auth-server.md](../../docs/auth-server.md). 

UI feature inventory: [features.md](./features.md). 
