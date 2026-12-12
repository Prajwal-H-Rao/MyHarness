// Lenient role parsing for stored users.

import { DEFAULT_ROLE, DEFAULT_ROLE_PERMISSIONS } from "./authorization.js";

/** Parse a roles value. Accepts array or string. Trims, lowercases, drops empty and unknown. */
export function parseRoles(raw: unknown): string[] {
  const out: string[] = [];
  const add = (value: string) => {
    const role = value.trim().toLowerCase();
    if (role === "" || !Object.prototype.hasOwnProperty.call(DEFAULT_ROLE_PERMISSIONS, role)) {
      return;
    }
    if (!out.includes(role)) {
      out.push(role);
    }
  };

  if (typeof raw === "string") {
    add(raw);
    return out;
  }
  if (Array.isArray(raw)) {
    for (const element of raw) {
      if (typeof element === "string") {
        add(element);
      }
    }
  }
  return out;
}

/** Return roles or the default when empty. */
export function rolesOrDefault(roles: string[]): string[] {
  return roles.length > 0 ? roles : [DEFAULT_ROLE];
}
