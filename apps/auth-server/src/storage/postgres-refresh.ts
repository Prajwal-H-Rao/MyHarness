// PostgreSQL refresh-token layer. Atomic rotation in a transaction.

import { createHash, randomBytes, randomUUID } from "node:crypto";
import { PgUserLayer } from "./postgres-users.js";
import { StorageError, STORAGE_ERRORS, type RotatedRefresh } from "./types.js";

/** Hash a raw refresh token. */
export function hashRefreshToken(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

function randomToken(): string {
  return randomBytes(32).toString("hex");
}

/** Adds refresh-token methods to the Postgres chain. */
export class PgRefreshLayer extends PgUserLayer {
  /** Issue a refresh token. Stores only the hash. */
  async issueRefresh(userId: string, ttlSeconds: number, familyId = ""): Promise<string> {
    const token = randomToken();
    const family = familyId === "" ? randomUUID() : familyId;
    await this.pool.query(
      `INSERT INTO refresh_tokens (token_hash, user_id, family_id, expires_at)
       VALUES ($1, $2, $3, now() + ($4 || ' seconds')::interval)`,
      [hashRefreshToken(token), userId, family, String(Math.floor(ttlSeconds))],
    );
    return token;
  }

  /** Rotate a refresh token. Reuse of a revoked token revokes its family. */
  async rotateRefresh(token: string, ttlSeconds: number): Promise<RotatedRefresh> {
    const tokenHash = hashRefreshToken(token);
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      // Lock the row. Concurrent rotations serialize.
      const current = await client.query<{
        user_id: string;
        family_id: string;
        revoked_at: Date | null;
        expires_at: Date;
      }>(
        `SELECT user_id, family_id, revoked_at, expires_at
         FROM refresh_tokens WHERE token_hash = $1 FOR UPDATE`,
        [tokenHash],
      );
      const row = current.rows[0];
      if (row === undefined) {
        await client.query("ROLLBACK");
        throw new StorageError(STORAGE_ERRORS.invalidRefresh);
      }
      if (row.revoked_at !== null) {
        // Reuse. Revoke the whole family.
        await client.query("UPDATE refresh_tokens SET revoked_at = now() WHERE family_id = $1 AND revoked_at IS NULL", [
          row.family_id,
        ]);
        await client.query("COMMIT");
        throw new StorageError(STORAGE_ERRORS.invalidRefresh);
      }
      if (row.expires_at.getTime() < Date.now()) {
        await client.query("UPDATE refresh_tokens SET revoked_at = now() WHERE token_hash = $1", [tokenHash]);
        await client.query("COMMIT");
        throw new StorageError(STORAGE_ERRORS.invalidRefresh);
      }

      const newToken = randomToken();
      const newHash = hashRefreshToken(newToken);
      await client.query(
        `INSERT INTO refresh_tokens (token_hash, user_id, family_id, expires_at)
         VALUES ($1, $2, $3, now() + ($4 || ' seconds')::interval)`,
        [newHash, row.user_id, row.family_id, String(Math.floor(ttlSeconds))],
      );
      await client.query(
        "UPDATE refresh_tokens SET revoked_at = now(), replaced_by = $2 WHERE token_hash = $1",
        [tokenHash, newHash],
      );
      await client.query("COMMIT");
      return { userId: row.user_id, refreshToken: newToken };
    } catch (error) {
      await client.query("ROLLBACK").catch(() => undefined);
      throw error;
    } finally {
      client.release();
    }
  }

  /** Revoke one refresh token. */
  async revokeRefresh(token: string): Promise<void> {
    await this.pool.query(
      "UPDATE refresh_tokens SET revoked_at = now() WHERE token_hash = $1 AND revoked_at IS NULL",
      [hashRefreshToken(token)],
    );
  }

  /** Revoke every refresh token for a user. */
  async revokeAllRefresh(userId: string): Promise<void> {
    await this.pool.query(
      "UPDATE refresh_tokens SET revoked_at = now() WHERE user_id = $1 AND revoked_at IS NULL",
      [userId],
    );
  }

  /** Count active refresh tokens for a user. Tests. */
  async activeRefreshForUser(userId: string): Promise<number> {
    const result = await this.pool.query<{ count: string }>(
      `SELECT count(*)::text AS count FROM refresh_tokens
       WHERE user_id = $1 AND revoked_at IS NULL AND expires_at > now()`,
      [userId],
    );
    return Number(result.rows[0]?.count ?? "0");
  }
}
