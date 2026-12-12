// PostgreSQL integration tests. Skipped unless TEST_DATABASE_URL is set.
// Point it at a scratch database. The test cleans up its own rows.

import { test } from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { Pool } from "pg";
import { migrate } from "../src/storage/migrate.js";
import { PostgresStorage } from "../src/storage/postgres-rbac.js";
import { StorageError } from "../src/storage/types.js";

const databaseUrl = process.env.TEST_DATABASE_URL;
const skip = databaseUrl === undefined ? "set TEST_DATABASE_URL to run" : false;

test("postgres: migrations, persistence, refresh, admin guard, oauth race", { skip }, async () => {
  const pool = new Pool({ connectionString: databaseUrl });
  const storage = new PostgresStorage(pool);
  const tag = randomBytes(4).toString("hex");
  try {
    // Migrations are ordered and idempotent.
    await migrate(pool, "migrations");
    assert.deepEqual(await migrate(pool, "migrations"), []);

    // Register + duplicate + login.
    const email = `neg-${tag}@example.com`;
    const user = await storage.register({ email, password: "password123", name: "Neg" });
    assert.deepEqual(user.roles, ["user"]);
    assert.notEqual(user.passwordHash, "password123");
    await assert.rejects(() => storage.register({ email: email.toUpperCase(), password: "password123" }), StorageError);
    await storage.verifyCredentials(email, "password123");

    // Refresh rotation and reuse.
    const first = await storage.issueRefresh(user.id, 3600);
    const rotated = await storage.rotateRefresh(first, 3600);
    assert.notEqual(rotated.refreshToken, first);
    await assert.rejects(() => storage.rotateRefresh(first, 3600), StorageError);
    await assert.rejects(() => storage.rotateRefresh(rotated.refreshToken, 3600), StorageError);

    // Admin race. Exactly one demotion wins.
    const adminA = await storage.register({ email: `neg-a-${tag}@example.com`, password: "password123" });
    const adminB = await storage.register({ email: `neg-b-${tag}@example.com`, password: "password123" });
    await storage.changeUserAccess(adminA.id, { roles: ["admin"] });
    await storage.changeUserAccess(adminB.id, { roles: ["admin"] });
    const results = await Promise.allSettled([
      storage.changeUserAccess(adminA.id, { roles: ["user"] }),
      storage.changeUserAccess(adminB.id, { roles: ["user"] }),
    ]);
    assert.equal(results.filter((r) => r.status === "fulfilled").length, 1);
    assert.equal(await storage.countAdmins(), 1);

    // Concurrent first OAuth login. Both succeed with one user.
    const oauth = await Promise.all([
      storage.oauthLogin({ provider: "google", providerUserId: `g-${tag}`, email: `neg-o-${tag}@example.com`, name: "O", emailVerified: true }),
      storage.oauthLogin({ provider: "google", providerUserId: `g-${tag}`, email: `neg-o-${tag}@example.com`, name: "O", emailVerified: true }),
    ]);
    assert.equal(oauth[0].id, oauth[1].id);

    // Disabled users are blocked.
    await storage.changeUserAccess(adminA.id, { disabled: true });
    await assert.rejects(() => storage.verifyCredentials(`neg-a-${tag}@example.com`, "password123"), StorageError);

    // Malformed ids are 4xx-shaped, not 500.
    assert.equal(await storage.findById("not-a-uuid"), undefined);
    await assert.rejects(() => storage.changeUserAccess("not-a-uuid", { roles: ["user"] }), StorageError);

    // Admin role must keep auth:admin.
    await assert.rejects(() => storage.setRolePermissions("admin", []), StorageError);
    // Unknown role is not a silent no-op.
    await assert.rejects(() => storage.setRolePermissions("does-not-exist", []), StorageError);
  } finally {
    // Remove test rows. Cascades clean links and refresh tokens.
    await pool.query("DELETE FROM users WHERE email LIKE $1 OR id IN (SELECT user_id FROM oauth_accounts WHERE provider_account_id LIKE $2)", [
      `neg-%${tag}%`,
      `g-${tag}%`,
    ]);
    await pool.end();
  }
});
