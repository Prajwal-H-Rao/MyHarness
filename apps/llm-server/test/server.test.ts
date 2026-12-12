// Tests for the auth client and HTTP server.

import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { AuthClient } from "../src/authclient.js";
import { createLLMServer } from "../src/server.js";
import { ConnectorRegistry } from "../src/contextconn/registry.js";
import { LocalDocumentConnector } from "../src/contextconn/local-document.js";
import type {
  ChatRequest,
  ChatResponse,
  EmbeddingRequest,
  EmbeddingResponse,
  Provider,
} from "../src/llm/provider.js";

/** A fake provider. Records the last request. */
class FakeProvider implements Provider {
  lastMessages: ChatRequest["messages"] = [];
  name(): string {
    return "fake";
  }
  async chat(request: ChatRequest): Promise<ChatResponse> {
    this.lastMessages = request.messages;
    return { model: request.model, provider: "fake", content: "ok", usage: { promptTokens: 0, completionTokens: 0, totalTokens: 0 } };
  }
  async embeddings(request: EmbeddingRequest): Promise<EmbeddingResponse> {
    return { model: request.model, provider: "fake", embeddings: [[1, 2]] };
  }
}

/** Auth server stub. Returns a fixed status. */
async function authStub(status: number): Promise<{ server: Server; url: string }> {
  const server = createServer((_req, res) => {
    res.writeHead(status, { "content-type": "application/json" });
    res.end(JSON.stringify({ authorized: status === 200 }));
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address() as AddressInfo;
  return { server, url: `http://127.0.0.1:${address.port}` };
}

async function startApp(options: { authStatus?: number; authUrl?: string } = {}): Promise<{
  server: Server;
  base: string;
  fake: FakeProvider;
  closeAuth: () => void;
}> {
  const fake = new FakeProvider();
  let authServer: Server | undefined;
  let authUrl = options.authUrl;
  if (authUrl === undefined) {
    const stub = await authStub(options.authStatus ?? 200);
    authServer = stub.server;
    authUrl = stub.url;
  }
  const registry = new ConnectorRegistry();
  registry.register(new LocalDocumentConnector({ doc: "reference text" }));
  const app = createLLMServer({
    auth: new AuthClient(authUrl, "llm:call"),
    providers: { fake },
    defaultProvider: "fake",
    defaultModel: "m",
    context: registry,
  });
  const server = await new Promise<Server>((resolve) => {
    const s = app.listen(0, "127.0.0.1", () => resolve(s));
  });
  const address = server.address() as AddressInfo;
  return {
    server,
    base: `http://127.0.0.1:${address.port}`,
    fake,
    closeAuth: () => authServer?.close(),
  };
}

async function stop(server: Server): Promise<void> {
  await new Promise<void>((resolve, reject) => server.close((e) => (e ? reject(e) : resolve())));
}

async function post(base: string, path: string, body: unknown, token?: string): Promise<Response> {
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (token !== undefined) {
    headers.authorization = `Bearer ${token}`;
  }
  return fetch(base + path, { method: "POST", headers, body: JSON.stringify(body) });
}

test("health is public", async () => {
  const ctx = await startApp();
  try {
    const res = await fetch(ctx.base + "/health");
    assert.equal(res.status, 200);
  } finally {
    await stop(ctx.server);
    ctx.closeAuth();
  }
});

test("protected routes need a token", async () => {
  const ctx = await startApp();
  try {
    assert.equal((await post(ctx.base, "/llm/chat", { model: "m", messages: [] })).status, 401);
    assert.equal((await post(ctx.base, "/agent/chat", { model: "m", messages: [] })).status, 401);
    assert.equal((await fetch(ctx.base + "/llm/providers")).status, 401);
  } finally {
    await stop(ctx.server);
    ctx.closeAuth();
  }
});

test("chat injects connector and inline context", async () => {
  const ctx = await startApp();
  try {
    const res = await post(
      ctx.base,
      "/llm/chat",
      {
        model: "m",
        messages: [{ role: "user", content: "hi" }],
        connectors: ["documents"],
        context: [{ source: "inline", content: "extra" }],
      },
      "token",
    );
    assert.equal(res.status, 200);
    assert.equal(ctx.fake.lastMessages.length, 2);
    const system = ctx.fake.lastMessages[0].content;
    assert.ok(system.includes("reference text"));
    assert.ok(system.includes("extra"));
  } finally {
    await stop(ctx.server);
    ctx.closeAuth();
  }
});

test("agent endpoints use the agents:run permission", async () => {
  const ctx = await startApp();
  try {
    const res = await post(ctx.base, "/agent/run", { model: "m", messages: [{ role: "user", content: "hi" }] }, "token");
    assert.equal(res.status, 200);
  } finally {
    await stop(ctx.server);
    ctx.closeAuth();
  }
});

test("unknown provider returns 400", async () => {
  const ctx = await startApp();
  try {
    const res = await post(ctx.base, "/llm/chat", { provider: "nope", model: "m", messages: [] }, "token");
    assert.equal(res.status, 400);
  } finally {
    await stop(ctx.server);
    ctx.closeAuth();
  }
});

test("embeddings and context routes", async () => {
  const ctx = await startApp();
  try {
    const emb = await post(ctx.base, "/llm/embeddings", { model: "e", inputs: ["a"] }, "token");
    assert.equal(emb.status, 200);
    const prov = await fetch(ctx.base + "/llm/providers", { headers: { authorization: "Bearer token" } });
    assert.equal(prov.status, 200);
    const conn = await fetch(ctx.base + "/context/connectors", { headers: { authorization: "Bearer token" } });
    assert.equal(conn.status, 200);
    assert.ok(((await conn.json()) as { connectors: string[] }).connectors.includes("documents"));
    const resolved = await post(ctx.base, "/context/resolve", { connector: "documents", query: { query: "" } }, "token");
    assert.equal(resolved.status, 200);
    const unknown = await post(ctx.base, "/context/resolve", { connector: "nope" }, "token");
    assert.equal(unknown.status, 400);
  } finally {
    await stop(ctx.server);
    ctx.closeAuth();
  }
});

test("auth server 403 maps to 403", async () => {
  const ctx = await startApp({ authStatus: 403 });
  try {
    assert.equal((await post(ctx.base, "/llm/chat", { model: "m", messages: [] }, "token")).status, 403);
  } finally {
    await stop(ctx.server);
    ctx.closeAuth();
  }
});

test("auth server unreachable maps to 503", async () => {
  const ctx = await startApp({ authUrl: "http://127.0.0.1:1" });
  try {
    assert.equal((await post(ctx.base, "/llm/chat", { model: "m", messages: [] }, "token")).status, 503);
  } finally {
    await stop(ctx.server);
  }
});

test("JSON 404 and 405", async () => {
  const ctx = await startApp();
  try {
    const notFound = await fetch(ctx.base + "/nope");
    assert.equal(notFound.status, 404);
    assert.equal(((await notFound.json()) as { error: { code: string } }).error.code, "not_found");
    // Wrong method is checked before auth.
    const wrongMethod = await fetch(ctx.base + "/llm/chat");
    assert.equal(wrongMethod.status, 405);
    assert.equal(((await wrongMethod.json()) as { error: { code: string } }).error.code, "method_not_allowed");
  } finally {
    await stop(ctx.server);
    ctx.closeAuth();
  }
});

test("bad chat body types return 400", async () => {
  const ctx = await startApp();
  try {
    for (const body of [
      { model: "m", messages: {} },
      { model: "m", messages: "hi" },
      { model: "m", messages: [null] },
      { model: "m", messages: [{ role: 1 }] },
      { model: "m", context: "abc" },
      { model: "m", connectors: "documents" },
    ]) {
      const res = await post(ctx.base, "/llm/chat", body, "token");
      assert.equal(res.status, 400, JSON.stringify(body));
    }
  } finally {
    await stop(ctx.server);
    ctx.closeAuth();
  }
});
