// Focused HTTP edge cases for the Express auth server.

import { test } from "node:test";
import assert from "node:assert/strict";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { createAuthServer } from "../src/server.js";
import { MemoryStorage } from "../src/storage/memory-rbac.js";

interface Context {
  server: Server;
  base: string;
}

async function start(): Promise<Context> {
  const app = createAuthServer({ storage: new MemoryStorage(), jwtSecret: "test-secret" });
  const server = await new Promise<Server>((resolve) => {
    const listening = app.listen(0, "127.0.0.1", () => resolve(listening));
  });
  const address = server.address() as AddressInfo;
  return { server, base: `http://127.0.0.1:${address.port}` };
}

async function stop(server: Server): Promise<void> {
  await new Promise<void>((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
}

async function post(base: string, path: string, body: unknown, token?: string): Promise<Response> {
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (token !== undefined) {
    headers.authorization = `Bearer ${token}`;
  }
  return fetch(base + path, { method: "POST", headers, body: JSON.stringify(body) });
}

async function errorCode(response: Response): Promise<string> {
  const body = (await response.json()) as { error: { code: string } };
  return body.error.code;
}

test("registration rejects non-object bodies and invalid fields with JSON errors", async (t) => {
  const ctx = await start();
  try {
    const invalidRequests: Array<{ name: string; body: unknown }> = [
      { name: "null body", body: null },
      { name: "array body", body: [] },
      { name: "missing email", body: { password: "password123" } },
      { name: "invalid email", body: { email: "not-an-email", password: "password123" } },
      { name: "short password", body: { email: "a@example.com", password: "short" } },
    ];

    for (const { name, body } of invalidRequests) {
      await t.test(name, async () => {
        const response = await post(ctx.base, "/auth/register", body);
        assert.equal(response.status, 400);
        assert.equal(response.headers.get("content-type"), "application/json; charset=utf-8");
        assert.equal(await errorCode(response), "invalid_input");
      });
    }
  } finally {
    await stop(ctx.server);
  }
});

test("protected profile route rejects missing and malformed bearer credentials", async (t) => {
  const ctx = await start();
  try {
    const cases: Array<{ name: string; authorization?: string }> = [
      { name: "missing authorization" },
      { name: "basic scheme", authorization: "Basic abc123" },
      { name: "empty bearer token", authorization: "Bearer " },
    ];

    for (const { name, authorization } of cases) {
      await t.test(name, async () => {
        const headers: Record<string, string> = {};
        if (authorization !== undefined) {
          headers.authorization = authorization;
        }
        const response = await fetch(ctx.base + "/auth/me", { headers });
        assert.equal(response.status, 401);
        assert.equal(await errorCode(response), "invalid_token");
      });
    }
  } finally {
    await stop(ctx.server);
  }
});

test("verify accepts a bearer token when the request body omits it", async () => {
  const ctx = await start();
  try {
    const registration = await post(ctx.base, "/auth/register", {
      email: "verify@example.com",
      password: "password123",
    });
    const { accessToken } = (await registration.json()) as { accessToken: string };
    const response = await fetch(ctx.base + "/auth/verify", {
      method: "POST",
      headers: { authorization: `Bearer ${accessToken}` },
    });

    assert.equal(response.status, 200);
    const body = (await response.json()) as { valid: boolean; claims: { sub: string } };
    assert.equal(body.valid, true);
    assert.equal(typeof body.claims.sub, "string");
  } finally {
    await stop(ctx.server);
  }
});

test("logout with all revokes the user's refresh sessions", async () => {
  const ctx = await start();
  try {
    const registration = await post(ctx.base, "/auth/register", {
      email: "logout@example.com",
      password: "password123",
    });
    const tokens = (await registration.json()) as { accessToken: string; refreshToken: string };
    const logout = await post(ctx.base, "/auth/logout", { all: true }, tokens.accessToken);
    assert.equal(logout.status, 200);
    assert.deepEqual(await logout.json(), { ok: true });

    const refresh = await post(ctx.base, "/auth/refresh", { refreshToken: tokens.refreshToken });
    assert.equal(refresh.status, 401);
    assert.equal(await errorCode(refresh), "invalid_refresh_token");
  } finally {
    await stop(ctx.server);
  }
});

test("CORS preflight is answered without authentication", async () => {
  const ctx = await start();
  try {
    const response = await fetch(ctx.base + "/auth/me", {
      method: "OPTIONS",
      headers: { origin: "http://localhost:3000", "access-control-request-method": "GET" },
    });
    assert.equal(response.status, 204);
    assert.equal(response.headers.get("access-control-allow-origin"), "http://localhost:3000");
    assert.equal(response.headers.get("access-control-allow-methods"), "GET, POST, PUT, OPTIONS");
    assert.equal(response.headers.get("access-control-allow-headers"), "Content-Type, Authorization, X-OAuth-Secret");
  } finally {
    await stop(ctx.server);
  }
});

test("oversized JSON bodies return a stable 413 error", async () => {
  const ctx = await start();
  try {
    const response = await fetch(ctx.base + "/auth/login", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ padding: "x".repeat(65 * 1024) }),
    });
    assert.equal(response.status, 413);
    assert.equal(await errorCode(response), "payload_too_large");
  } finally {
    await stop(ctx.server);
  }
});
