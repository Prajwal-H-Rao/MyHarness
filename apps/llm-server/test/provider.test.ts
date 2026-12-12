// Tests for providers and context handling.

import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { OpenAICompatibleProvider } from "../src/llm/openai-compatible.js";
import { ConnectorRegistry } from "../src/contextconn/registry.js";
import { LocalDocumentConnector } from "../src/contextconn/local-document.js";
import { buildMessages } from "../src/contextconn/builder.js";

async function stub(handler: (body: string) => { status: number; body: string }): Promise<{ server: Server; url: string; seen: string[] }> {
  const seen: string[] = [];
  const server = createServer((req, res) => {
    let raw = "";
    req.on("data", (chunk) => (raw += chunk));
    req.on("end", () => {
      seen.push(raw);
      const result = handler(raw);
      res.writeHead(result.status, { "content-type": "application/json" });
      res.end(result.body);
    });
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address() as AddressInfo;
  return { server, url: `http://127.0.0.1:${address.port}`, seen };
}

test("chat sends messages and parses usage", async () => {
  const s = await stub(() => ({
    status: 200,
    body: JSON.stringify({
      model: "local-model",
      choices: [{ message: { role: "assistant", content: "hello" }, finish_reason: "stop" }],
      usage: { prompt_tokens: 3, completion_tokens: 1, total_tokens: 4 },
    }),
  }));
  try {
    const provider = new OpenAICompatibleProvider("local", s.url + "/v1", "key123");
    const response = await provider.chat({ model: "m", messages: [{ role: "user", content: "hi" }] });
    assert.equal(response.content, "hello");
    assert.equal(response.provider, "local");
    assert.equal(response.usage.totalTokens, 4);
    const sent = JSON.parse(s.seen[0]) as { model: string; messages: unknown[] };
    assert.equal(sent.model, "m");
    assert.equal(sent.messages.length, 1);
  } finally {
    s.server.close();
  }
});

test("embeddings returns vectors", async () => {
  const s = await stub(() => ({
    status: 200,
    body: JSON.stringify({ model: "e", data: [{ embedding: [0.1, 0.2] }, { embedding: [0.3, 0.4] }] }),
  }));
  try {
    const provider = new OpenAICompatibleProvider("local", s.url, "");
    const response = await provider.embeddings({ model: "e", inputs: ["a", "b"] });
    assert.equal(response.embeddings.length, 2);
    assert.equal(response.embeddings[1][0], 0.3);
  } finally {
    s.server.close();
  }
});

test("provider error body and key are not leaked", async () => {
  const s = await stub(() => ({
    status: 401,
    body: JSON.stringify({ error: { message: "Incorrect API key provided: sk-LEAKED. Authorization=Bearer sk-SERVERSIDE" } }),
  }));
  try {
    const provider = new OpenAICompatibleProvider("remote", s.url, "sk-SERVERSIDE");
    await assert.rejects(
      () => provider.chat({ model: "m", messages: [] }),
      (error: unknown) => {
        const message = (error as Error).message;
        assert.equal(message, "provider status 401");
        assert.equal(message.includes("sk-SERVERSIDE"), false);
        assert.equal(message.includes("sk-LEAKED"), false);
        return true;
      },
    );
  } finally {
    s.server.close();
  }
});

test("malformed provider URL is not echoed", async () => {
  const provider = new OpenAICompatibleProvider("remote", "http://key:secret@127.0.0.1:bad", "");
  await assert.rejects(
    () => provider.chat({ model: "m", messages: [] }),
    (error: unknown) => {
      assert.equal((error as Error).message, "invalid provider request");
      return true;
    },
  );
});

test("registry and local document connector", async () => {
  const registry = new ConnectorRegistry();
  registry.register(new LocalDocumentConnector({ "b.md": "bananas", "a.md": "apples and oranges" }));
  assert.deepEqual(registry.names(), ["documents"]);
  const all = await registry.resolve("documents", { query: "" });
  assert.deepEqual(all.map((i) => i.source), ["documents:a.md", "documents:b.md"]);
  const matched = await registry.resolve("documents", { query: "bananas" });
  assert.equal(matched.length, 1);
  assert.equal(matched[0].source, "documents:b.md");
  const limited = await registry.resolve("documents", { query: "", limit: 1 });
  assert.equal(limited.length, 1);
  assert.equal(limited[0].source, "documents:a.md");
  await assert.rejects(() => registry.resolve("nope", { query: "" }));
});

test("buildMessages injects context into the system message", () => {
  const messages = buildMessages(
    "you are helpful",
    [{ source: "documents:a", content: "ctx" }],
    [{ role: "user", content: "q" }],
  );
  assert.equal(messages.length, 2);
  assert.equal(messages[0].role, "system");
  assert.ok(messages[0].content.includes("ctx"));
  assert.ok(messages[0].content.includes("documents:a"));
  assert.equal(messages[1].content, "q");
});

test("buildMessages with no system prompt adds a system message", () => {
  const messages = buildMessages("", [{ source: "s", content: "c" }], [{ role: "user", content: "q" }]);
  assert.equal(messages[0].role, "system");
  assert.equal(messages.length, 2);
});
