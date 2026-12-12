# apps/llm-server

LLM backend. **Node.js + Express 5. TypeScript.** 

Handles LLM API calls, context handling, context connector logic, and local LLM connector logic. Every LLM and context call goes through the auth server. 

Package `@myharness/llm-server`. 

Run `cd apps/llm-server && npm run dev`. Listens on `:4100`. 

Docs: [docs/harness-backend.md](../../docs/harness-backend.md). 

Tests `npm test`. 
