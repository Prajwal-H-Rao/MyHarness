// Tests for the user store.

import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { UserStore } from "../src/users.js";
import { AuthError } from "../src/errors.js";
import { hashPassword } from "../src/password.js";

test("register creates a public user with default role", async () => {
  const store = new UserStore();
  const user = await store.register({ email: "A@Example.com", password: "password123", name: "A" });
  assert.equal(user.email, "a@example.com");
  assert.deepEqual(user.roles, ["user"]);
  assert.equal("passwordHash" in user, false);
});

test("name defaults to email", async () => {
  const store = new UserStore();
  const user = await store.register({ email: "a@example.com", password: "password123" });
  assert.equal(user.name, "a@example.com");
});

test("duplicate email rejected case-insensitively", async () => {
  const store = new UserStore();
  await store.register({ email: "a@example.com", password: "password123" });
  await assert.rejects(
    () => store.register({ email: "A@example.com", password: "password123" }),
    (error: unknown) => error instanceof AuthError && error.code === "user_exists",
  );
});

test("invalid email and short password rejected", async () => {
  const store = new UserStore();
  await assert.rejects(() => store.register({ email: "nope", password: "password123" }), AuthError);
  await assert.rejects(() => store.register({ email: "a@example.com", password: "short" }), AuthError);
});

test("registration cannot self-assign roles", async () => {
  const store = new UserStore();
  const user = await store.register({
    email: "a@example.com",
    password: "password123",
    ...({ roles: ["admin"] } as object),
  });
  assert.deepEqual(user.roles, ["user"]);
});

test("verify credentials", async () => {
  const store = new UserStore();
  await store.register({ email: "a@example.com", password: "password123" });
  const user = await store.verifyCredentials("a@example.com", "password123");
  assert.equal(user.email, "a@example.com");
  await assert.rejects(() => store.verifyCredentials("a@example.com", "wrong-wrong"), AuthError);
  await assert.rejects(() => store.verifyCredentials("ghost@example.com", "password123"), AuthError);
});

test("password stored hashed", async () => {
  const store = new UserStore();
  await store.register({ email: "a@example.com", password: "password123" });
  const stored = await store.findByEmail("a@example.com");
  assert.ok(stored);
  assert.notEqual(stored.passwordHash, "password123");
  assert.ok(stored.passwordHash.startsWith("bcrypt$"));
});

test("persistence round trip", async () => {
  const dir = await mkdtemp(join(tmpdir(), "auth-store-"));
  const filePath = join(dir, "users.json");
  try {
    const store = new UserStore(filePath);
    await store.register({ email: "a@example.com", password: "password123" });
    const reloaded = new UserStore(filePath);
    await reloaded.load();
    const user = await reloaded.verifyCredentials("a@example.com", "password123");
    assert.equal(user.email, "a@example.com");
    const raw = await readFile(filePath, "utf8");
    assert.ok(!raw.includes("password123"));
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("concurrent register keeps every user", async () => {
  const dir = await mkdtemp(join(tmpdir(), "auth-store-"));
  const filePath = join(dir, "users.json");
  try {
    const store = new UserStore(filePath);
    const count = 16;
    await Promise.all(
      Array.from({ length: count }, (_, i) =>
        store.register({ email: `user${i}@example.com`, password: "password123" }),
      ),
    );
    const reloaded = new UserStore(filePath);
    await reloaded.load();
    assert.equal((await reloaded.list()).length, count);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("oauth links only a verified email", async () => {
  const store = new UserStore();
  await store.register({ email: "victim@example.com", password: "password123" });
  const unverified = await store.oauthLogin({
    provider: "google", providerUserId: "attacker", email: "victim@example.com", name: "A", emailVerified: false,
  });
  assert.notEqual(unverified.email, "victim@example.com");
  const victim = await store.findByEmail("victim@example.com");
  assert.equal(victim?.oauthProvider, undefined);

  await store.oauthLogin({
    provider: "github", providerUserId: "ok", email: "victim@example.com", name: "V", emailVerified: true,
  });
  const linked = await store.findByEmail("victim@example.com");
  assert.equal(linked?.oauthProvider, "github");
});

test("load validates store entries", async () => {
  const dir = await mkdtemp(join(tmpdir(), "auth-store-"));
  const filePath = join(dir, "users.json");
  try {
    const hash = await hashPassword("password123");
    const entries = [
      null,
      { id: "", email: "x@example.com", passwordHash: hash, roles: ["user"] },
      { id: "bad-email", email: "nope", passwordHash: hash, roles: ["user"] },
      { id: "no-hash", email: "y@example.com", roles: ["user"] },
      { id: "ok", email: "OK@Example.com", passwordHash: hash, roles: [" Admin ", "", "superuser", 3] },
      { id: "dup", email: "ok@example.com", passwordHash: hash, roles: ["user"] },
      { id: "no-roles", email: "z@example.com", passwordHash: hash, roles: [] },
    ];
    await writeFile(filePath, JSON.stringify(entries), "utf8");
    const store = new UserStore(filePath);
    await store.load();
    const list = await store.list();
    const byId = new Map(list.map((u) => [u.id, u]));
    assert.equal(byId.has(""), false);
    assert.equal(byId.has("bad-email"), false);
    assert.equal(byId.has("no-hash"), false);
    assert.equal(byId.has("dup"), false); // duplicate email
    assert.equal(byId.get("ok")?.email, "ok@example.com");
    assert.deepEqual(byId.get("ok")?.roles, ["admin"]);
    assert.deepEqual(byId.get("no-roles")?.roles, ["user"]);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("null store file loads empty", async () => {
  const dir = await mkdtemp(join(tmpdir(), "auth-store-"));
  const filePath = join(dir, "users.json");
  try {
    await writeFile(filePath, "null", "utf8");
    const store = new UserStore(filePath);
    await store.load();
    assert.equal((await store.list()).length, 0);
    // Register still works after an empty load.
    await store.register({ email: "a@example.com", password: "password123" });
    assert.equal((await store.list()).length, 1);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
