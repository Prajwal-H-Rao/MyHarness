// PostgreSQL user layer. Base of the Postgres storage chain.

import type { Pool, PoolClient, QueryResultRow } from "pg";
import { SUPERUSER_ROLE } from "../authorization.js";
import { normalizeEmail, validateEmail } from "../email.js";
import { DUMMY_HASH, hashPassword, validatePassword, verifyPassword } from "../password.js";
import { StorageError, STORAGE_ERRORS, type RegisterInput, type UserRecord } from "./types.js";

/** A raw user row. */
interface UserRow extends QueryResultRow {
  id: string;
  email: string | null;
  name: string;
  password_hash: string | null;
  created_at: Date;
  disabled_at: Date | null;
}

/** A raw OAuth row. */
interface OAuthRow extends QueryResultRow {
  provider: string;
  provider_account_id: string;
}

/** User queries shared by the Postgres layers. */
export class PgUserLayer {
  protected readonly pool: Pool;

  constructor(pool: Pool) {
    this.pool = pool;
  }

  /** Build a user record from a row plus its links. */
  protected async hydrate(row: UserRow): Promise<UserRecord> {
    const roles = await this.pool.query<{ role_name: string }>(
      "SELECT role_name FROM user_roles WHERE user_id = $1 ORDER BY role_name",
      [row.id],
    );
    const accounts = await this.pool.query<OAuthRow>(
      "SELECT provider, provider_account_id FROM oauth_accounts WHERE user_id = $1",
      [row.id],
    );
    const user: UserRecord = {
      id: row.id,
      email: row.email === null ? "" : row.email,
      name: row.name,
      passwordHash: row.password_hash ?? "",
      roles: roles.rows.map((r) => r.role_name),
      createdAt: row.created_at.toISOString(),
      oauthAccounts: accounts.rows.map((a) => ({
        provider: a.provider,
        providerAccountId: a.provider_account_id,
      })),
    };
    if (row.disabled_at !== null) {
      user.disabledAt = row.disabled_at.toISOString();
    }
    return user;
  }

  /** Register a password account in one transaction. */
  async register(input: RegisterInput): Promise<UserRecord> {
    let email: string;
    try {
      email = validateEmail(input.email ?? "");
    } catch (error) {
      throw new StorageError(STORAGE_ERRORS.invalidInput, (error as Error).message);
    }
    try {
      validatePassword(input.password ?? "");
    } catch (error) {
      throw new StorageError(STORAGE_ERRORS.invalidInput, (error as Error).message);
    }
    const name =
      typeof input.name === "string" && input.name.trim() !== "" ? input.name.trim() : email;
    const passwordHash = await hashPassword(input.password);

    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      const inserted = await client.query<UserRow>(
        `INSERT INTO users (email, name, password_hash)
         VALUES ($1, $2, $3)
         RETURNING id, email, name, password_hash, created_at, disabled_at`,
        [email, name, passwordHash],
      );
      await client.query("INSERT INTO user_roles (user_id, role_name) VALUES ($1, 'user')", [
        inserted.rows[0].id,
      ]);
      await client.query("COMMIT");
      return this.hydrate(inserted.rows[0]);
    } catch (error) {
      await client.query("ROLLBACK").catch(() => undefined);
      if (isUniqueViolation(error)) {
        throw new StorageError(STORAGE_ERRORS.userExists);
      }
      throw error;
    } finally {
      client.release();
    }
  }

  /** Find by id. Returns undefined for a malformed id. */
  async findById(id: string): Promise<UserRecord | undefined> {
    if (!UUID_PATTERN.test(id)) {
      return undefined;
    }
    const result = await this.pool.query<UserRow>(
      "SELECT id, email, name, password_hash, created_at, disabled_at FROM users WHERE id = $1",
      [id],
    );
    const row = result.rows[0];
    return row === undefined ? undefined : this.hydrate(row);
  }

  /** Find by email. Case-insensitive. */
  async findByEmail(email: string): Promise<UserRecord | undefined> {
    const result = await this.pool.query<UserRow>(
      `SELECT id, email, name, password_hash, created_at, disabled_at
       FROM users WHERE lower(email) = $1`,
      [normalizeEmail(email)],
    );
    const row = result.rows[0];
    return row === undefined ? undefined : this.hydrate(row);
  }

  /** Check email and password. Reject disabled accounts. */
  async verifyCredentials(email: string, password: string): Promise<UserRecord> {
    const user = await this.findByEmail(email);
    const hash = user !== undefined && user.passwordHash !== "" ? user.passwordHash : DUMMY_HASH;
    const ok = await verifyPassword(password, hash);
    if (user === undefined || user.passwordHash === "" || !ok || user.disabledAt !== undefined) {
      throw new StorageError(STORAGE_ERRORS.invalidCredentials);
    }
    return user;
  }

  /** Find or create an OAuth account. Link only by verified email. */
  async oauthLogin(profile: {
    provider: string;
    providerUserId: string;
    email: string;
    name: string;
    emailVerified: boolean;
  }): Promise<UserRecord> {
    if (profile.provider === "" || profile.providerUserId === "") {
      throw new StorageError(STORAGE_ERRORS.invalidInput, "oauth profile incomplete");
    }
    let email = normalizeEmail(profile.email ?? "");
    if (email !== "") {
      try {
        validateEmail(email);
      } catch {
        email = "";
      }
    }
    if (!profile.emailVerified) {
      email = "";
    }
    const name =
      (profile.name ?? "").trim() !== ""
        ? (profile.name ?? "").trim()
        : email !== ""
          ? email
          : profile.providerUserId;

    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      const linked = await client.query<UserRow>(
        `SELECT u.id, u.email, u.name, u.password_hash, u.created_at, u.disabled_at
         FROM users u JOIN oauth_accounts oa ON oa.user_id = u.id
         WHERE oa.provider = $1 AND oa.provider_account_id = $2`,
        [profile.provider, profile.providerUserId],
      );
      if (linked.rows[0] !== undefined) {
        await client.query("COMMIT");
        return this.hydrate(linked.rows[0]);
      }

      if (email !== "") {
        const existing = await client.query<UserRow>(
          "SELECT id, email, name, password_hash, created_at, disabled_at FROM users WHERE lower(email) = $1",
          [email],
        );
        if (existing.rows[0] !== undefined) {
          await client.query(
            `INSERT INTO oauth_accounts (provider, provider_account_id, user_id)
             VALUES ($1, $2, $3) ON CONFLICT DO NOTHING`,
            [profile.provider, profile.providerUserId, existing.rows[0].id],
          );
          await client.query("COMMIT");
          return this.hydrate(existing.rows[0]);
        }
      }

      const created = await client.query<UserRow>(
        `INSERT INTO users (email, name) VALUES (NULLIF($1, ''), $2)
         RETURNING id, email, name, password_hash, created_at, disabled_at`,
        [email, name],
      );
      await client.query(
        `INSERT INTO oauth_accounts (provider, provider_account_id, user_id) VALUES ($1, $2, $3)`,
        [profile.provider, profile.providerUserId, created.rows[0].id],
      );
      await client.query("INSERT INTO user_roles (user_id, role_name) VALUES ($1, 'user')", [
        created.rows[0].id,
      ]);
      await client.query("COMMIT");
      return this.hydrate(created.rows[0]);
    } catch (error) {
      await client.query("ROLLBACK").catch(() => undefined);
      // Concurrent first login. Another request won the insert.
      if (isUniqueViolation(error)) {
        const winner = await this.pool.query<UserRow>(
          `SELECT u.id, u.email, u.name, u.password_hash, u.created_at, u.disabled_at
           FROM users u JOIN oauth_accounts oa ON oa.user_id = u.id
           WHERE oa.provider = $1 AND oa.provider_account_id = $2`,
          [profile.provider, profile.providerUserId],
        );
        if (winner.rows[0] !== undefined) {
          return this.hydrate(winner.rows[0]);
        }
        if (email !== "") {
          const byEmail = await this.pool.query<UserRow>(
            "SELECT id, email, name, password_hash, created_at, disabled_at FROM users WHERE lower(email) = $1",
            [email],
          );
          if (byEmail.rows[0] !== undefined) {
            await this.pool.query(
              `INSERT INTO oauth_accounts (provider, provider_account_id, user_id)
               VALUES ($1, $2, $3) ON CONFLICT DO NOTHING`,
              [profile.provider, profile.providerUserId, byEmail.rows[0].id],
            );
            return this.hydrate(byEmail.rows[0]);
          }
        }
      }
      throw error;
    } finally {
      client.release();
    }
  }

  /** List users. */
  async listUsers(): Promise<UserRecord[]> {
    const result = await this.pool.query<UserRow>(
      "SELECT id, email, name, password_hash, created_at, disabled_at FROM users ORDER BY created_at",
    );
    return Promise.all(result.rows.map((row) => this.hydrate(row)));
  }

  /** Count enabled admins. */
  async countAdmins(): Promise<number> {
    const result = await this.pool.query<{ count: string }>(
      `SELECT count(DISTINCT u.id)::text AS count
       FROM users u JOIN user_roles ur ON ur.user_id = u.id
       WHERE ur.role_name = $1 AND u.disabled_at IS NULL`,
      [SUPERUSER_ROLE],
    );
    return Number(result.rows[0]?.count ?? "0");
  }


}

/** UUID shape. Guards uuid casts from malformed input. */
export const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Detect a Postgres unique violation. */
export function isUniqueViolation(error: unknown): boolean {
  return typeof error === "object" && error !== null && (error as { code?: string }).code === "23505";
}
