// PostgreSQL RBAC layer. Completes the Postgres storage adapter.

import { PgRefreshLayer } from "./postgres-refresh.js";
import { SUPERUSER_ROLE } from "../authorization.js";
import {
  StorageError,
  STORAGE_ERRORS,
  type PermissionRecord,
  type RoleRecord,
  type Storage,
  type UserRecord,
} from "./types.js";

interface UserRow {
  id: string;
  email: string | null;
  name: string;
  password_hash: string | null;
  created_at: Date;
  disabled_at: Date | null;
}

interface RoleRow {
  name: string;
  description: string;
  is_system: boolean;
  permissions: string[] | null;
}

/** Full PostgreSQL storage adapter. */
export class PostgresStorage extends PgRefreshLayer implements Storage {
  /** Serialized access change. Advisory lock + transaction. Last-admin invariant. */
  async changeUserAccess(
    userId: string,
    change: { roles?: string[]; disabled?: boolean; grantedBy?: string },
  ): Promise<UserRecord> {
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(userId)) {
      throw new StorageError(STORAGE_ERRORS.notFound);
    }
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      // One admin change at a time across processes.
      await client.query("SELECT pg_advisory_xact_lock(hashtext('myharness:admin-guard'))");
      const target = await client.query<UserRow>(
        "SELECT id, email, name, password_hash, created_at, disabled_at FROM users WHERE id = $1 FOR UPDATE",
        [userId],
      );
      const row = target.rows[0];
      if (row === undefined) {
        throw new StorageError(STORAGE_ERRORS.notFound);
      }
      const currentRoles = await client.query<{ role_name: string }>(
        "SELECT role_name FROM user_roles WHERE user_id = $1",
        [userId],
      );
      const roles = change.roles ?? currentRoles.rows.map((r) => r.role_name);
      const disabled = change.disabled ?? row.disabled_at !== null;
      const wasAdmin = currentRoles.rows.some((r) => r.role_name === SUPERUSER_ROLE) && row.disabled_at === null;
      const staysAdmin = roles.includes(SUPERUSER_ROLE) && !disabled;
      if (wasAdmin && !staysAdmin) {
        const count = await client.query<{ count: string }>(
          `SELECT count(DISTINCT u.id)::text AS count FROM users u
           JOIN user_roles ur ON ur.user_id = u.id
           WHERE ur.role_name = $1 AND u.disabled_at IS NULL`,
          [SUPERUSER_ROLE],
        );
        if (Number(count.rows[0]?.count ?? "0") <= 1) {
          throw new StorageError(STORAGE_ERRORS.conflict, "cannot remove the last administrator");
        }
      }
      if (change.roles !== undefined) {
        for (const role of [...new Set(roles)]) {
          const found = await client.query("SELECT 1 FROM roles WHERE name = $1", [role]);
          if (found.rowCount === 0) {
            throw new StorageError(STORAGE_ERRORS.invalidInput, `unknown role: ${role}`);
          }
        }
        await client.query("DELETE FROM user_roles WHERE user_id = $1", [userId]);
        for (const role of [...new Set(roles)]) {
          await client.query(
            "INSERT INTO user_roles (user_id, role_name, granted_by) VALUES ($1, $2, $3)",
            [userId, role, change.grantedBy ?? null],
          );
        }
      }
      if (change.disabled !== undefined) {
        await client.query(
          "UPDATE users SET disabled_at = CASE WHEN $2 THEN now() ELSE NULL END, updated_at = now() WHERE id = $1",
          [userId, change.disabled],
        );
      }
      await client.query("COMMIT");
      return (await this.findById(userId)) as UserRecord;
    } catch (error) {
      await client.query("ROLLBACK").catch(() => undefined);
      throw error;
    } finally {
      client.release();
    }
  }

  /** List roles with permission grants. */
  async listRoles(): Promise<RoleRecord[]> {
    const result = await this.pool.query<RoleRow>(
      `SELECT r.name, r.description, r.is_system,
              COALESCE(array_agg(rp.permission_key ORDER BY rp.permission_key)
                       FILTER (WHERE rp.permission_key IS NOT NULL), '{}') AS permissions
       FROM roles r LEFT JOIN role_permissions rp ON rp.role_name = r.name
       GROUP BY r.name ORDER BY r.name`,
    );
    return result.rows.map((row) => ({
      name: row.name,
      description: row.description,
      isSystem: row.is_system,
      permissions: row.permissions ?? [],
    }));
  }

  /** Create a role. */
  async createRole(name: string, description: string): Promise<void> {
    const clean = (name ?? "").trim().toLowerCase();
    if (clean === "" || !/^[a-z][a-z0-9_-]*$/.test(clean)) {
      throw new StorageError(STORAGE_ERRORS.invalidInput, "invalid role name");
    }
    try {
      await this.pool.query("INSERT INTO roles (name, description) VALUES ($1, $2)", [clean, description]);
    } catch (error) {
      if ((error as { code?: string }).code === "23505") {
        throw new StorageError(STORAGE_ERRORS.roleExists, "role already exists");
      }
      throw error;
    }
  }

  /** Update a role description. */
  async updateRole(name: string, description: string): Promise<void> {
    const result = await this.pool.query(
      "UPDATE roles SET description = $2, updated_at = now() WHERE name = $1",
      [name, description],
    );
    if (result.rowCount === 0) {
      throw new StorageError(STORAGE_ERRORS.notFound);
    }
  }

  /** Replace role permission grants. Unknown keys are rejected by the FK. */
  async setRolePermissions(name: string, permissions: string[]): Promise<void> {
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      const role = await client.query("SELECT 1 FROM roles WHERE name = $1", [name]);
      if (role.rowCount === 0) {
        throw new StorageError(STORAGE_ERRORS.notFound);
      }
      // The admin role must keep auth:admin. Avoid a total lockout.
      if (name === "admin" && !permissions.includes("auth:admin")) {
        throw new StorageError(STORAGE_ERRORS.forbidden, "admin role must keep auth:admin");
      }
      await client.query("DELETE FROM role_permissions WHERE role_name = $1", [name]);
      for (const key of [...new Set(permissions)]) {
        await client.query(
          "INSERT INTO role_permissions (role_name, permission_key) VALUES ($1, $2)",
          [name, key],
        );
      }
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK").catch(() => undefined);
      if ((error as { code?: string }).code === "23503") {
        throw new StorageError(STORAGE_ERRORS.invalidInput, "unknown permission");
      }
      throw error;
    } finally {
      client.release();
    }
  }

  /** List the permission catalog. */
  async listPermissions(): Promise<PermissionRecord[]> {
    const result = await this.pool.query<{ key: string; description: string }>(
      "SELECT key, description FROM permissions ORDER BY key",
    );
    return result.rows.map((row) => ({ key: row.key, description: row.description }));
  }

  /** Check permission from current role grants. */
  async hasPermission(roles: string[], permission: string): Promise<boolean> {
    if (roles.length === 0) {
      return false;
    }
    const result = await this.pool.query(
      `SELECT 1 FROM role_permissions
       WHERE role_name = ANY($1::text[]) AND permission_key = $2 LIMIT 1`,
      [roles, permission],
    );
    return (result.rowCount ?? 0) > 0;
  }
}
