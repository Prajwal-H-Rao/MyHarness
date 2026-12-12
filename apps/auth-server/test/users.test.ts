// Tests for the in-memory storage adapter.

import { test } from "node:test";
import assert from "node:assert/strict";
import { MemoryStorage } from "../src/storage/memory-rbac.js";
import { StorageError } from "../src/storage/types.js";

test("register creates a user with the default role", async () => {
  const s = new MemoryStorage();
  const user = await s.register({ email: "A@Example.com", password: "password123", name: "A" });
  assert.equal(user.email, "a@example.com");
  assert.deepEqual(user.roles, ["user"]);
  assert.ok(user.passwordHash.startsWith("bcrypt$"));
});

test("name defaults to email", async () => {
  const s = new MemoryStorage();
  const user = await s.register({ email: "a@example.com", password: "password123" });
  assert.equal(user.name, "a@example.com");
});

test("duplicate email rejected case-insensitively", async () => {
  const s = new MemoryStorage();
  await s.register({ email: "a@example.com", password: "password123" });
  await assert.rejects(
    () => s.register({ email: "A@example.com", password: "password123" }),
    (error: unknown) => error instanceof StorageError && error.kind === "user already exists",
  );
});

test("invalid email and short password rejected", async () => {
  const s = new MemoryStorage();
  await assert.rejects(() => s.register({ email: "nope", password: "password123" }), StorageError);
  await assert.rejects(() => s.register({ email: "a@example.com", password: "short" }), StorageError);
});

test("verify credentials", async () => {
  const s = new MemoryStorage();
  await s.register({ email: "a@example.com", password: "password123" });
  const user = await s.verifyCredentials("a@example.com", "password123");
  assert.equal(user.email, "a@example.com");
  await assert.rejects(() => s.verifyCredentials("a@example.com", "wrong-wrong"), StorageError);
  await assert.rejects(() => s.verifyCredentials("ghost@example.com", "password123"), StorageError);
});

test("disabled user cannot authenticate", async () => {
  const s = new MemoryStorage();
  const user = await s.register({ email: "a@example.com", password: "password123" });
  await s.changeUserAccess(user.id, { disabled: true });
  await assert.rejects(() => s.verifyCredentials("a@example.com", "password123"), StorageError);
});

test("oauth links only a verified email", async () => {
  const s = new MemoryStorage();
  await s.register({ email: "victim@example.com", password: "password123" });
  const unverified = await s.oauthLogin({
    provider: "google", providerUserId: "attacker", email: "victim@example.com", name: "A", emailVerified: false,
  });
  assert.notEqual(unverified.email, "victim@example.com");
  const victim = await s.findByEmail("victim@example.com");
  assert.equal(victim?.oauthAccounts.length, 0);

  await s.oauthLogin({
    provider: "github", providerUserId: "ok", email: "victim@example.com", name: "V", emailVerified: true,
  });
  const linked = await s.findByEmail("victim@example.com");
  assert.equal(linked?.oauthAccounts[0]?.provider, "github");
});

test("one user can hold multiple provider identities", async () => {
  const s = new MemoryStorage();
  await s.register({ email: "a@example.com", password: "password123" });
  await s.oauthLogin({ provider: "google", providerUserId: "g", email: "a@example.com", name: "A", emailVerified: true });
  await s.oauthLogin({ provider: "github", providerUserId: "h", email: "a@example.com", name: "A", emailVerified: true });
  const user = await s.findByEmail("a@example.com");
  assert.deepEqual(user?.oauthAccounts.map((a) => a.provider).sort(), ["github", "google"]);
});

test("roles and permissions from storage", async () => {
  const s = new MemoryStorage();
  assert.equal(await s.hasPermission(["user"], "workspace:read"), true);
  assert.equal(await s.hasPermission(["user"], "auth:admin"), false);
  assert.equal(await s.hasPermission(["admin"], "auth:admin"), true);

  await s.createRole("auditor", "Read-only");
  await s.setRolePermissions("auditor", ["users:read"]);
  assert.equal(await s.hasPermission(["auditor"], "users:read"), true);

  // Grant changes apply immediately.
  await s.setRolePermissions("auditor", []);
  assert.equal(await s.hasPermission(["auditor"], "users:read"), false);
  await assert.rejects(() => s.setRolePermissions("auditor", ["nope:key"]), StorageError);
});

test("count admins", async () => {
  const s = new MemoryStorage();
  assert.equal(await s.countAdmins(), 0);
  const user = await s.register({ email: "a@example.com", password: "password123" });
  await s.changeUserAccess(user.id, { roles: ["admin"] });
  assert.equal(await s.countAdmins(), 1);
  // The only admin cannot be disabled.
  await assert.rejects(() => s.changeUserAccess(user.id, { disabled: true }), StorageError);
  assert.equal(await s.countAdmins(), 1);
  const second = await s.register({ email: "b@example.com", password: "password123" });
  await s.changeUserAccess(second.id, { roles: ["admin"] });
  await s.changeUserAccess(user.id, { disabled: true });
  assert.equal(await s.countAdmins(), 1);
});

test("unknown role assignment rejected", async () => {
  const s = new MemoryStorage();
  const user = await s.register({ email: "a@example.com", password: "password123" });
  await assert.rejects(() => s.changeUserAccess(user.id, { roles: ["nope"] }), StorageError);
});

test("duplicate role rejected", async () => {
  const s = new MemoryStorage();
  await s.createRole("auditor", "Read");
  await assert.rejects(() => s.createRole("auditor", "Again"), StorageError);
});
