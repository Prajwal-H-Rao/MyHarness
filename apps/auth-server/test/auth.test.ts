// Tests for JWT, password, authorization, and refresh stores.

import { test } from "node:test";
import { createHmac } from "node:crypto";
import assert from "node:assert/strict";
import { signJwt, verifyJwt, base64urlEncode } from "../src/jwt.js";
import { hashPassword, verifyPassword, validatePassword } from "../src/password.js";
import { authorize, can, hasRole } from "../src/authorization.js";
import { RefreshStore, RefreshError } from "../src/refresh.js";
import { AuthError } from "../src/errors.js";
import { parseRoles } from "../src/roles.js";

const SECRET = "test-secret";

// JWT.

test("sign then verify round trip", () => {
  const token = signJwt({ sub: "user-1", roles: ["user"] }, SECRET, { expiresInSeconds: 60 });
  const claims = verifyJwt(token, SECRET);
  assert.equal(claims.sub, "user-1");
  assert.deepEqual(claims.roles, ["user"]);
});

test("wrong secret fails", () => {
  const token = signJwt({ sub: "u" }, SECRET, { expiresInSeconds: 60 });
  assert.throws(() => verifyJwt(token, "other"), AuthError);
});

test("tampered payload fails", () => {
  const token = signJwt({ sub: "u", roles: ["user"] }, SECRET, { expiresInSeconds: 60 });
  const parts = token.split(".");
  const forged = base64urlEncode(JSON.stringify({ sub: "u", roles: ["admin"] }));
  assert.throws(() => verifyJwt(`${parts[0]}.${forged}.${parts[2]}`, SECRET), AuthError);
});

test("alg none rejected", () => {
  const header = base64urlEncode(JSON.stringify({ alg: "none", typ: "JWT" }));
  const body = base64urlEncode(JSON.stringify({ sub: "u", exp: 9999999999 }));
  assert.throws(() => verifyJwt(`${header}.${body}.`, SECRET), AuthError);
});

test("expired token fails with token_expired", () => {
  const token = signJwt({ sub: "u" }, SECRET, { expiresInSeconds: 10, nowSeconds: 1000 });
  assert.throws(
    () => verifyJwt(token, SECRET, { nowSeconds: 1011 }),
    (error: unknown) => error instanceof AuthError && error.code === "token_expired",
  );
});

test("missing exp rejected", () => {
  const token = signJwt({ sub: "u" }, SECRET, { nowSeconds: 1000 });
  assert.throws(() => verifyJwt(token, SECRET), AuthError);
});

test("exp zero rejected", () => {
  const header = base64urlEncode(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const payload = base64urlEncode(JSON.stringify({ sub: "u", exp: 0 }));
  const signingInput = `${header}.${payload}`;
  const signature = createHmac("sha256", SECRET).update(signingInput).digest("base64url");
  assert.throws(
    () => verifyJwt(`${signingInput}.${signature}`, SECRET),
    (error: unknown) => error instanceof AuthError && error.code === "token_expired",
  );
});

test("issuer and audience checked", () => {
  const token = signJwt({ sub: "u" }, SECRET, { expiresInSeconds: 60, issuer: "auth", audience: "harness" });
  assert.doesNotThrow(() => verifyJwt(token, SECRET, { issuer: "auth", audience: "harness" }));
  assert.throws(() => verifyJwt(token, SECRET, { issuer: "other" }), AuthError);
  assert.throws(() => verifyJwt(token, SECRET, { audience: "other" }), AuthError);
});

test("missing subject rejected", () => {
  const token = signJwt({ sub: "" }, SECRET, { expiresInSeconds: 60 });
  assert.throws(() => verifyJwt(token, SECRET), AuthError);
});

test("nowSeconds zero is rejected", () => {
  assert.throws(() => signJwt({ sub: "u" }, SECRET, { nowSeconds: 0 }), /non-zero/);
  assert.throws(() => signJwt({ sub: "u" }, SECRET, { nowSeconds: Number.NaN }), /non-zero|finite/);
  const token = signJwt({ sub: "u" }, SECRET, { expiresInSeconds: 60 });
  assert.throws(() => verifyJwt(token, SECRET, { nowSeconds: 0 }), /non-zero/);
});

// Password.

test("hash then verify", async () => {
  const hash = await hashPassword("correct horse battery staple");
  assert.equal(await verifyPassword("correct horse battery staple", hash), true);
  assert.equal(await verifyPassword("wrong", hash), false);
});

test("hash is salted", async () => {
  const a = await hashPassword("same-password");
  const b = await hashPassword("same-password");
  assert.notEqual(a, b);
});

test("malformed hash returns false", async () => {
  assert.equal(await verifyPassword("x", "not-a-hash"), false);
  assert.equal(await verifyPassword("x", ""), false);
});

test("password length validated", () => {
  assert.throws(() => validatePassword("short"));
  assert.throws(() => validatePassword(""));
  assert.doesNotThrow(() => validatePassword("long-enough-password"));
});

// Authorization.

test("roles and permissions", () => {
  assert.equal(hasRole(["user", "admin"], "admin"), true);
  assert.equal(can(["user"], "workspace:read"), true);
  assert.equal(can(["user"], "auth:admin"), false);
  assert.equal(can(["admin"], "anything:at-all"), true);
});

test("authorize rejects missing role or permission", () => {
  assert.doesNotThrow(() => authorize(["user"], { role: "user", permission: "workspace:read" }));
  assert.throws(() => authorize(["user"], { role: "admin" }), AuthError);
  assert.throws(() => authorize(["user"], { permission: "auth:admin" }), AuthError);
});

test("parseRoles normalizes and drops unknown", () => {
  assert.deepEqual(parseRoles([" Admin ", "user", "", "superuser", null, 3]), ["admin", "user"]);
  assert.deepEqual(parseRoles("ADMIN"), ["admin"]);
  assert.deepEqual(parseRoles("garbage"), []);
  assert.deepEqual(parseRoles({}), []);
});

// Refresh.

test("refresh rotates and detects reuse", () => {
  const store = new RefreshStore();
  const first = store.issue("user-1", 3600);
  const rotated = store.rotate(first, 3600);
  assert.equal(rotated.userId, "user-1");
  assert.notEqual(rotated.refreshToken, first);
  // Reuse of the old token revokes the family.
  assert.throws(() => store.rotate(first, 3600), RefreshError);
  assert.throws(() => store.rotate(rotated.refreshToken, 3600), RefreshError);
});

test("refresh expiry and logout all", () => {
  const store = new RefreshStore();
  const expired = store.issue("u", -1);
  assert.throws(() => store.rotate(expired, 3600), RefreshError);
  const token = store.issue("u", 3600);
  store.revokeAllForUser("u");
  assert.throws(() => store.rotate(token, 3600), RefreshError);
  assert.equal(store.activeForUser("u"), 0);
});
