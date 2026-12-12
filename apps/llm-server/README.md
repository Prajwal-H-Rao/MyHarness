# apps/llm-server

LLM backend. **Node.js + Express 5. TypeScript.** 

Handles LLM API calls, context handling, context connector logic, and local LLM connector logic. Every LLM and context call goes through the auth server. 

Package `@myharness/llm-server`. 

Run `cd apps/llm-server && npm run dev`. Listens on `:4100`. 

Docs: [docs/harness-backend.md](../../docs/harness-backend.md). 

Tests `npm test`. HTTP coverage includes route authorization and error mapping, request validation, configured provider/model defaults, generation-option forwarding, context resolution failures, provider errors, and CORS preflight.
