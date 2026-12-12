// Focused HTTP edge cases for the Express LLM server.

import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { AuthClient } from "../src/authclient.js";
import { ConnectorRegistry } from "../src/contextconn/registry.js";
import { createLLMServer } from "../src/server.js";
import type {
  ChatRequest,
  ChatResponse,
  EmbeddingRequest,
  EmbeddingResponse,
  Provider,
} from "../src/llm/provider.js";

class RecordingProvider implements Provider {
  chatRequest?: ChatRequest;
  embeddingRequest?: EmbeddingRequest;

  name(): string {
    return "recording";
  }

  async chat(request: ChatRequest): Promise<ChatResponse> {
    this.chatRequest = request;
    return {
      model: request.model,
      provider: this.name(),
      content: "reply",
      usage: { promptTokens: 2, completionTokens: 1, totalTokens: 3 },
    };
  }

  async embeddings(request: EmbeddingRequest): Promise<EmbeddingResponse> {
    this.embeddingRequest = request;
    return { model: request.model, provider: this.name(), embeddings: [[0.1, 0.2]] };
  }
}

interface Context {
  server: Server;
  authServer: Server;
  base: string;
  provider: RecordingProvider;
}

async function start(authStatus = 200): Promise<Context> {
  const authServer = createServer((_request, response) => {
    response.writeHead(authStatus, { "content-type": "application/json" });
    response.end(JSON.stringify({ authorized: authStatus === 200 }));
  });
  await new Promise<void>((resolve) => authServer.listen(0, "127.0.0.1", resolve));
  const authAddress = authServer.address() as AddressInfo;
  const provider = new RecordingProvider();
  const app = createLLMServer({
    auth: new AuthClient(`http://127.0.0.1:${authAddress.port}`, "llm:call"),
    providers: { recording: provider },
    defaultProvider: "recording",
    defaultModel: "default-model",
    context: new ConnectorRegistry(),
  });
  const server = await new Promise<Server>((resolve) => {
    const listening = app.listen(0, "127.0.0.1", () => resolve(listening));
  });
  const address = server.address() as AddressInfo;
  return { server, authServer, base: `http://127.0.0.1:${address.port}`, provider };
}

async function stop(server: Server): Promise<void> {
  await new Promise<void>((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
}

async function post(base: string, path: string, body: unknown): Promise<Response> {
  return fetch(base + path, {
    method: "POST",
    headers: { authorization: "Bearer valid-token", "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

async function errorCode(response: Response): Promise<string> {
  const body = (await response.json()) as { error: { code: string } };
  return body.error.code;
}

test("chat uses configured defaults and forwards generation options", async () => {
  const ctx = await start();
  try {
    const response = await post(ctx.base, "/llm/chat", {
      messages: [{ role: "user", content: "question" }],
      temperature: 0.25,
      maxTokens: 24,
      systemPrompt: "Be concise.",
    });
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), {
      model: "default-model",
      provider: "recording",
      content: "reply",
      usage: { promptTokens: 2, completionTokens: 1, totalTokens: 3 },
    });
    assert.deepEqual(ctx.provider.chatRequest, {
      model: "default-model",
      messages: [
        { role: "system", content: "Be concise." },
        { role: "user", content: "question" },
      ],
      temperature: 0.25,
      maxTokens: 24,
    });
  } finally {
    await stop(ctx.server);
    await stop(ctx.authServer);
  }
});

test("embeddings uses configured defaults and forwards string inputs", async () => {
  const ctx = await start();
  try {
    const response = await post(ctx.base, "/llm/embeddings", { inputs: ["first", "second"] });
    assert.equal(response.status, 200);
    assert.deepEqual(ctx.provider.embeddingRequest, {
      model: "default-model",
      inputs: ["first", "second"],
    });
    assert.deepEqual(await response.json(), {
      model: "default-model",
      provider: "recording",
      embeddings: [[0.1, 0.2]],
    });
  } finally {
    await stop(ctx.server);
    await stop(ctx.authServer);
  }
});

test("context resolution rejects unknown connectors with a connector error", async () => {
  const ctx = await start();
  try {
    const response = await post(ctx.base, "/context/resolve", {
      connector: "missing",
      query: { query: "search" },
    });
    assert.equal(response.status, 400);
    assert.equal(await errorCode(response), "connector_error");
  } finally {
    await stop(ctx.server);
    await stop(ctx.authServer);
  }
});

test("chat validates malformed connector, context, and query fields", async (t) => {
  const ctx = await start();
  try {
    const invalidBodies: Array<{ name: string; body: unknown }> = [
      { name: "provider must be a string", body: { provider: 3 } },
      { name: "context item requires string source and content", body: { context: [{ source: "doc" }] } },
      { name: "connectors must be strings", body: { connectors: ["documents", 3] } },
      { name: "connector query must be an object", body: { connectorQuery: "search" } },
    ];

    for (const { name, body } of invalidBodies) {
      await t.test(name, async () => {
        const response = await post(ctx.base, "/llm/chat", body);
        assert.equal(response.status, 400);
        assert.equal(await errorCode(response), "invalid_input");
      });
    }
  } finally {
    await stop(ctx.server);
    await stop(ctx.authServer);
  }
});

test("authorization failures include stable status and error codes", async () => {
  const ctx = await start(403);
  try {
    const response = await post(ctx.base, "/llm/chat", { messages: [] });
    assert.equal(response.status, 403);
    assert.equal(await errorCode(response), "forbidden");
  } finally {
    await stop(ctx.server);
    await stop(ctx.authServer);
  }
});

test("provider failures are mapped to a sanitized 502 response", async () => {
  const ctx = await start();
  try {
    ctx.provider.chat = async () => {
      throw new Error("provider status 429");
    };
    const response = await post(ctx.base, "/llm/chat", { messages: [] });
    assert.equal(response.status, 502);
    assert.deepEqual(await response.json(), {
      error: { code: "provider_error", message: "provider status 429" },
    });
  } finally {
    await stop(ctx.server);
    await stop(ctx.authServer);
  }
});

test("CORS preflight is answered without contacting the auth server", async () => {
  const ctx = await start(503);
  try {
    const response = await fetch(ctx.base + "/llm/chat", {
      method: "OPTIONS",
      headers: { origin: "http://localhost:3000", "access-control-request-method": "POST" },
    });
    assert.equal(response.status, 204);
    assert.equal(response.headers.get("access-control-allow-origin"), "http://localhost:3000");
    assert.equal(response.headers.get("access-control-allow-methods"), "GET, POST, OPTIONS");
    assert.equal(response.headers.get("access-control-allow-headers"), "Content-Type, Authorization");
  } finally {
    await stop(ctx.server);
    await stop(ctx.authServer);
  }
});
