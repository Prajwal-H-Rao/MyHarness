// In-memory RBAC layer. Completes the memory storage adapter.

import { MemoryRefreshLayer } from "./memory-refresh.js";
import {
  DEFAULT_ROLE,
  DEFAULT_ROLE_PERMISSIONS,
  SUPERUSER_ROLE,
} from "../authorization.js";
import {
  StorageError,
  STORAGE_ERRORS,
  cloneUser,
  type PermissionRecord,
  type RoleRecord,
  type Storage,
  type UserRecord,
} from "./types.js";

/** Full in-memory storage for tests and local dev. */
export class MemoryStorage extends MemoryRefreshLayer implements Storage {
  private readonly roles = new Map<string, RoleRecord>();
  private readonly permissions = new Map<string, PermissionRecord>();

  constructor() {
    super();
    // Seed the same catalog as the SQL migration.
    for (const [name, permissions] of Object.entries(DEFAULT_ROLE_PERMISSIONS)) {
      this.roles.set(name, {
        name,
        description: name === SUPERUSER_ROLE ? "Administrator. Grants every permission" : "Default role for new accounts",
        isSystem: true,
        permissions: [...permissions],
      });
    }
    for (const [roleName, permissions] of Object.entries(DEFAULT_ROLE_PERMISSIONS)) {
      void roleName;
      for (const key of permissions) {
        this.permissions.set(key, { key, description: key });
      }
    }
  }

  /** List roles with grants. */
  async listRoles(): Promise<RoleRecord[]> {
    return [...this.roles.values()].map((r) => ({ ...r, permissions: [...r.permissions] }));
  }

  /** Create a role. */
  async createRole(name: string, description: string): Promise<void> {
    const clean = (name ?? "").trim().toLowerCase();
    if (clean === "" || !/^[a-z][a-z0-9_-]*$/.test(clean)) {
      throw new StorageError(STORAGE_ERRORS.invalidInput, "invalid role name");
    }
    if (this.roles.has(clean)) {
      throw new StorageError(STORAGE_ERRORS.roleExists, "role already exists");
    }
    this.roles.set(clean, { name: clean, description, isSystem: false, permissions: [] });
  }

  /** Update a role description. */
  async updateRole(name: string, description: string): Promise<void> {
    const role = this.roles.get(name);
    if (role === undefined) {
      throw new StorageError(STORAGE_ERRORS.notFound);
    }
    role.description = description;
  }

  /** Replace a role's permission grants. Unknown permissions are rejected. */
  async setRolePermissions(name: string, permissions: string[]): Promise<void> {
    const role = this.roles.get(name);
    if (role === undefined) {
      throw new StorageError(STORAGE_ERRORS.notFound);
    }
    for (const key of permissions) {
      if (!this.permissions.has(key)) {
        throw new StorageError(STORAGE_ERRORS.invalidInput, `unknown permission: ${key}`);
      }
    }
    // The admin role must keep auth:admin. Avoid a total lockout.
    if (name === SUPERUSER_ROLE && !permissions.includes("auth:admin")) {
      throw new StorageError(STORAGE_ERRORS.forbidden, "admin role must keep auth:admin");
    }
    role.permissions = [...new Set(permissions)];
  }

  /** List the permission catalog. */
  async listPermissions(): Promise<PermissionRecord[]> {
    return [...this.permissions.values()].map((p) => ({ ...p }));
  }

  /** Check permission from current role grants. Superuser grants all. */
  async hasPermission(roles: string[], permission: string): Promise<boolean> {
    for (const roleName of roles) {
      const role = this.roles.get(roleName);
      if (role?.permissions.includes(permission)) {
        return true;
      }
    }
    return false;
  }

  /** Serialized access change. Enforces the last-admin invariant atomically. */
  async changeUserAccess(
    userId: string,
    change: { roles?: string[]; disabled?: boolean; grantedBy?: string },
  ): Promise<UserRecord> {
    const run = this.accessChain.then(() => this.applyAccess(userId, change));
    this.accessChain = run.catch(() => undefined);
    return run;
  }

  private accessChain: Promise<unknown> = Promise.resolve();

  private async applyAccess(
    userId: string,
    change: { roles?: string[]; disabled?: boolean },
  ): Promise<UserRecord> {
    const user = this.users.get(userId);
    if (user === undefined) {
      throw new StorageError(STORAGE_ERRORS.notFound);
    }
    const nextRoles = change.roles ?? user.roles;
    // Reject unknown roles, like the PostgreSQL adapter.
    for (const role of nextRoles) {
      if (!this.roles.has(role)) {
        throw new StorageError(STORAGE_ERRORS.invalidInput, `unknown role: ${role}`);
      }
    }
    const nextDisabled = change.disabled ?? user.disabledAt !== undefined;
    const wasAdmin = user.roles.includes(SUPERUSER_ROLE) && user.disabledAt === undefined;
    const staysAdmin = nextRoles.includes(SUPERUSER_ROLE) && !nextDisabled;
    if (wasAdmin && !staysAdmin && (await this.countAdmins()) <= 1) {
      throw new StorageError(STORAGE_ERRORS.conflict, "cannot remove the last administrator");
    }
    user.roles = [...new Set(nextRoles)];
    if (change.disabled !== undefined) {
      if (change.disabled) {
        user.disabledAt = new Date().toISOString();
      } else {
        delete user.disabledAt;
      }
    }
    return cloneUser(user);
  }

  /** Count users that hold the admin role. Bootstrap and last-admin checks. */
  async countAdmins(): Promise<number> {
    let count = 0;
    for (const user of this.users.values()) {
      if (user.roles.includes(SUPERUSER_ROLE) && user.disabledAt === undefined) {
        count += 1;
      }
    }
    return count;
  }
}

/** Default role name. */
export const MEMORY_DEFAULT_ROLE = DEFAULT_ROLE;
