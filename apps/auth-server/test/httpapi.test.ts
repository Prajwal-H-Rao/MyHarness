// HTTP tests for the Express auth server.

import { test } from "node:test";
import assert from "node:assert/strict";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { createAuthServer } from "../src/server.js";
import { MemoryStorage } from "../src/storage/memory-rbac.js";

const SECRET = "test-secret";

interface Ctx {
  server: Server;
  base: string;
}

async function start(options: { oauthSecret?: string } = {}): Promise<Ctx> {
  const app = createAuthServer({
    storage: new MemoryStorage(),
    jwtSecret: SECRET,
    oauthSecret: options.oauthSecret,
  });
  const server = await new Promise<Server>((resolve) => {
    const s = app.listen(0, "127.0.0.1", () => resolve(s));
  });
  const address = server.address() as AddressInfo;
  return { server, base: `http://127.0.0.1:${address.port}` };
}

async function stop(ctx: Ctx): Promise<void> {
  await new Promise<void>((resolve, reject) => ctx.server.close((e) => (e ? reject(e) : resolve())));
}

async function call(
  base: string,
  method: string,
  path: string,
  body?: unknown,
  token?: string,
  headers: Record<string, string> = {},
): Promise<Response> {
  const init: RequestInit = { method, headers: { "content-type": "application/json", ...headers } };
  if (body !== undefined) {
    init.body = JSON.stringify(body);
  }
  if (token !== undefined) {
    (init.headers as Record<string, string>).authorization = `Bearer ${token}`;
  }
  return fetch(base + path, init);
}

interface TokenBody {
  user: { id: string; email: string; roles: string[] };
  accessToken: string;
  refreshToken: string;
  tokenType: string;
  expiresIn: number;
}

test("health", async () => {
  const ctx = await start();
  try {
    const res = await call(ctx.base, "GET", "/health");
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { status: "ok" });
  } finally {
    await stop(ctx);
  }
});

test("register, login, me, verify, authorize, refresh, reuse, logout", async () => {
  const ctx = await start();
  try {
    const reg = await call(ctx.base, "POST", "/auth/register", {
      email: "a@example.com", password: "password123", name: "A", roles: ["admin"],
    });
    assert.equal(reg.status, 201);
    const registered = (await reg.json()) as TokenBody;
    assert.deepEqual(registered.user.roles, ["user"]);
    assert.ok(registered.accessToken && registered.refreshToken);

    const dup = await call(ctx.base, "POST", "/auth/register", { email: "A@example.com", password: "password123" });
    assert.equal(dup.status, 409);

    const login = await call(ctx.base, "POST", "/auth/login", { email: "a@example.com", password: "password123" });
    assert.equal(login.status, 200);
    const logged = (await login.json()) as TokenBody;

    assert.equal((await call(ctx.base, "GET", "/auth/me", undefined, logged.accessToken)).status, 200);
    assert.equal(
      (await call(ctx.base, "POST", "/auth/verify", { token: logged.accessToken })).status,
      200,
    );
    assert.equal(
      (await call(ctx.base, "POST", "/auth/authorize", { role: "user", permission: "workspace:read" }, logged.accessToken)).status,
      200,
    );
    assert.equal(
      (await call(ctx.base, "POST", "/auth/authorize", { role: "admin" }, logged.accessToken)).status,
      403,
    );

    const refreshed = await call(ctx.base, "POST", "/auth/refresh", { refreshToken: logged.refreshToken });
    assert.equal(refreshed.status, 200);
    const rotated = (await refreshed.json()) as TokenBody;

    // Reuse detects theft and revokes the family.
    assert.equal((await call(ctx.base, "POST", "/auth/refresh", { refreshToken: logged.refreshToken })).status, 401);
    assert.equal((await call(ctx.base, "POST", "/auth/refresh", { refreshToken: rotated.refreshToken })).status, 401);

    assert.equal(
      (await call(ctx.base, "POST", "/auth/logout", { refreshToken: rotated.refreshToken }, rotated.accessToken)).status,
      200,
    );
  } finally {
    await stop(ctx);
  }
});

test("bad password and missing token", async () => {
  const ctx = await start();
  try {
    await call(ctx.base, "POST", "/auth/register", { email: "a@example.com", password: "password123" });
    const bad = await call(ctx.base, "POST", "/auth/login", { email: "a@example.com", password: "wrong-wrong" });
    assert.equal(bad.status, 401);
    assert.equal((await call(ctx.base, "GET", "/auth/me")).status, 401);
  } finally {
    await stop(ctx);
  }
});

test("forged token rejected", async () => {
  const ctx = await start();
  try {
    const { signJwt } = await import("../src/jwt.js");
    const forged = signJwt({ sub: "x", roles: ["admin"] }, "attacker-secret", { expiresInSeconds: 60 });
    assert.equal((await call(ctx.base, "GET", "/auth/me", undefined, forged)).status, 401);
    assert.equal((await call(ctx.base, "POST", "/auth/verify", { token: forged })).status, 401);
  } finally {
    await stop(ctx);
  }
});

test("verify rejects a token for a missing user", async () => {
  const ctx = await start();
  try {
    const { signJwt } = await import("../src/jwt.js");
    const ghost = signJwt({ sub: "ghost", roles: ["user"] }, SECRET, { expiresInSeconds: 60 });
    assert.equal((await call(ctx.base, "POST", "/auth/verify", { token: ghost })).status, 401);
  } finally {
    await stop(ctx);
  }
});

test("oauth token exchange needs the shared secret", async () => {
  const ctx = await start({ oauthSecret: "shh" });
  try {
    const profile = { provider: "google", providerUserId: "ext-1", email: "o@example.com", name: "O", emailVerified: true };
    assert.equal((await call(ctx.base, "POST", "/auth/oauth", profile)).status, 401);
    assert.equal((await call(ctx.base, "POST", "/auth/oauth", profile, undefined, { "x-oauth-secret": "wrong" })).status, 401);

    const ok = await call(ctx.base, "POST", "/auth/oauth", profile, undefined, { "x-oauth-secret": "shh" });
    assert.equal(ok.status, 200);
    const body = (await ok.json()) as TokenBody;
    assert.ok(body.accessToken && body.refreshToken);
    assert.equal((await call(ctx.base, "POST", "/auth/authorize", { role: "user" }, body.accessToken)).status, 200);

    const missing = { provider: "google" };
    assert.equal((await call(ctx.base, "POST", "/auth/oauth", missing, undefined, { "x-oauth-secret": "shh" })).status, 400);
  } finally {
    await stop(ctx);
  }
});

test("JSON 404 and 405", async () => {
  const ctx = await start();
  try {
    const notFound = await call(ctx.base, "GET", "/nope");
    assert.equal(notFound.status, 404);
    assert.equal(notFound.headers.get("content-type"), "application/json; charset=utf-8");
    assert.equal(((await notFound.json()) as { error: { code: string } }).error.code, "not_found");

    const wrongMethod = await call(ctx.base, "GET", "/auth/login");
    assert.equal(wrongMethod.status, 405);
    assert.equal(((await wrongMethod.json()) as { error: { code: string } }).error.code, "method_not_allowed");

    const head = await fetch(ctx.base + "/health", { method: "HEAD" });
    assert.equal(head.status, 200);
  } finally {
    await stop(ctx);
  }
});

test("invalid JSON body returns 400", async () => {
  const ctx = await start();
  try {
    const res = await fetch(ctx.base + "/auth/login", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: "{ not json",
    });
    assert.equal(res.status, 400);
  } finally {
    await stop(ctx);
  }
});
