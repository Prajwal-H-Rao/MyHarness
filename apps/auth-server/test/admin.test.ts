// Admin access-management tests. In-memory storage.

import { test } from "node:test";
import assert from "node:assert/strict";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { createAuthServer } from "../src/server.js";
import { MemoryStorage } from "../src/storage/memory-rbac.js";

interface Ctx {
  server: Server;
  base: string;
  storage: MemoryStorage;
}

async function start(): Promise<Ctx> {
  const storage = new MemoryStorage();
  const app = createAuthServer({ storage, jwtSecret: "test-secret" });
  const server = await new Promise<Server>((resolve) => {
    const s = app.listen(0, "127.0.0.1", () => resolve(s));
  });
  const address = server.address() as AddressInfo;
  return { server, base: `http://127.0.0.1:${address.port}`, storage };
}

async function stop(ctx: Ctx): Promise<void> {
  await new Promise<void>((resolve, reject) => ctx.server.close((e) => (e ? reject(e) : resolve())));
}

async function post(base: string, path: string, body: unknown, token?: string): Promise<Response> {
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (token !== undefined) {
    headers.authorization = `Bearer ${token}`;
  }
  return fetch(base + path, { method: "POST", headers, body: JSON.stringify(body) });
}

async function put(base: string, path: string, body: unknown, token: string): Promise<Response> {
  return fetch(base + path, {
    method: "PUT",
    headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
    body: JSON.stringify(body),
  });
}

async function register(base: string, email: string): Promise<{ accessToken: string; user: { id: string } }> {
  const res = await post(base, "/auth/register", { email, password: "password123" });
  assert.equal(res.status, 201);
  return (await res.json()) as { accessToken: string; user: { id: string } };
}

test("admin routes require auth:admin", async () => {
  const ctx = await start();
  try {
    const plain = await register(ctx.base, "plain@example.com");
    assert.equal((await fetch(ctx.base + "/admin/users", { headers: { authorization: `Bearer ${plain.accessToken}` } })).status, 403);
    assert.equal((await fetch(ctx.base + "/admin/users")).status, 401);
  } finally {
    await stop(ctx);
  }
});

test("admin lists users, assigns roles, and guards the last admin", async () => {
  const ctx = await start();
  try {
    const admin = await register(ctx.base, "admin@example.com");
    await ctx.storage.changeUserAccess(admin.user.id, { roles: ["admin"] });
    const other = await register(ctx.base, "other@example.com");

    const list = await fetch(ctx.base + "/admin/users", { headers: { authorization: `Bearer ${admin.accessToken}` } });
    assert.equal(list.status, 200);
    assert.equal(((await list.json()) as { users: unknown[] }).users.length, 2);

    // Assign the auditor role after creating it.
    assert.equal((await post(ctx.base, "/admin/roles", { name: "auditor", description: "Read" }, admin.accessToken)).status, 201);
    assert.equal(
      (await put(ctx.base, "/admin/roles/auditor/permissions", { permissions: ["users:read"] }, admin.accessToken)).status,
      200,
    );
    assert.equal((await put(ctx.base, `/admin/users/${other.user.id}/roles`, { roles: ["auditor"] }, admin.accessToken)).status, 200);

    // The only admin cannot be disabled or demoted.
    assert.equal((await put(ctx.base, `/admin/users/${admin.user.id}/disabled`, { disabled: true }, admin.accessToken)).status, 409);
    assert.equal((await put(ctx.base, `/admin/users/${admin.user.id}/roles`, { roles: ["user"] }, admin.accessToken)).status, 409);

    // With a second admin, demotion is allowed.
    assert.equal((await put(ctx.base, `/admin/users/${other.user.id}/roles`, { roles: ["admin"] }, admin.accessToken)).status, 200);
    assert.equal((await put(ctx.base, `/admin/users/${admin.user.id}/roles`, { roles: ["user"] }, admin.accessToken)).status, 200);
  } finally {
    await stop(ctx);
  }
});
