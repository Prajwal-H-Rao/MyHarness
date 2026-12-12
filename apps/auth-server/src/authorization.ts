// Role-based authorization.

import { AuthError } from "./errors.js";

/** Superuser role. Grants every permission. */
export const SUPERUSER_ROLE = "admin";

/** Default role for new accounts. */
export const DEFAULT_ROLE = "user";

/** Permission names. */
export const PERMISSIONS = {
  workspaceRead: "workspace:read",
  workspaceWrite: "workspace:write",
  agentsRun: "agents:run",
  llmCall: "llm:call",
  contextRead: "context:read",
  contextWrite: "context:write",
  usersRead: "users:read",
  usersWrite: "users:write",
  authAdmin: "auth:admin",
} as const;

export type Permission = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

/** Default permissions for each role. */
export const DEFAULT_ROLE_PERMISSIONS: Record<string, string[]> = {
  [DEFAULT_ROLE]: [
    PERMISSIONS.workspaceRead,
    PERMISSIONS.workspaceWrite,
    PERMISSIONS.agentsRun,
    PERMISSIONS.llmCall,
    PERMISSIONS.contextRead,
    PERMISSIONS.contextWrite,
  ],
  [SUPERUSER_ROLE]: [
    PERMISSIONS.workspaceRead,
    PERMISSIONS.workspaceWrite,
    PERMISSIONS.agentsRun,
    PERMISSIONS.llmCall,
    PERMISSIONS.contextRead,
    PERMISSIONS.contextWrite,
    PERMISSIONS.usersRead,
    PERMISSIONS.usersWrite,
    PERMISSIONS.authAdmin,
  ],
};

/** Roles known to the authorization model. */
export function knownRole(role: string): boolean {
  return Object.prototype.hasOwnProperty.call(DEFAULT_ROLE_PERMISSIONS, role);
}

/** Check that roles include a role. */
export function hasRole(roles: string[], role: string): boolean {
  return roles.includes(role);
}

/** Collect every permission granted to roles. */
export function permissionsFor(roles: string[]): string[] {
  const granted = new Set<string>();
  for (const role of roles) {
    for (const permission of DEFAULT_ROLE_PERMISSIONS[role] ?? []) {
      granted.add(permission);
    }
  }
  return [...granted];
}

/** Check that roles grant a permission. Superuser grants all. */
export function can(roles: string[], permission: string): boolean {
  if (hasRole(roles, SUPERUSER_ROLE)) {
    return true;
  }
  return permissionsFor(roles).includes(permission);
}

/** Requirement for `authorize`. Empty fields are not checked. */
export interface Requirement {
  role?: string;
  permission?: string;
}

/** Throw an AuthError forbidden when roles do not satisfy the requirement. */
export function authorize(roles: string[], requirement: Requirement): void {
  if (requirement.role !== undefined && requirement.role !== "" && !hasRole(roles, requirement.role)) {
    throw new AuthError("forbidden", `role required: ${requirement.role}`, 403);
  }
  if (
    requirement.permission !== undefined &&
    requirement.permission !== "" &&
    !can(roles, requirement.permission)
  ) {
    throw new AuthError("forbidden", `permission required: ${requirement.permission}`, 403);
  }
}
