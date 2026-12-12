// Admin access-management routes. All require auth:admin.
// Roles and grants come from storage, so changes apply immediately.

import type { Request, RequestHandler } from "express";
import { AuthError } from "./errors.js";
import { PERMISSIONS, SUPERUSER_ROLE } from "./authorization.js";
import { toPublicUser, type Storage, type UserRecord } from "./storage/types.js";

/** Route registrar shape shared with the server. */
export type Route = (method: "get" | "post" | "put", path: string, handler: RequestHandler) => void;

function stringList(value: unknown, field: string): string[] {
  if (!Array.isArray(value) || value.some((v) => typeof v !== "string")) {
    throw new AuthError("invalid_input", `${field} must be an array of strings`, 400);
  }
  return [...new Set(value as string[])];
}

/** Register /admin routes. */
export function registerAdminRoutes(
  route: Route,
  storage: Storage,
  authenticate: (req: Request) => Promise<UserRecord>,
): void {
  const requireAdmin = async (req: Request): Promise<UserRecord> => {
    const user = await authenticate(req);
    if (!(await storage.hasPermission(user.roles, PERMISSIONS.authAdmin))) {
      throw new AuthError("forbidden", `permission required: ${PERMISSIONS.authAdmin}`, 403);
    }
    return user;
  };

  route("get", "/admin/users", async (req, res) => {
    await requireAdmin(req);
    const users = await storage.listUsers();
    res.json({ users: users.map(toPublicUser) });
  });

  route("put", "/admin/users/:id/roles", async (req, res) => {
    const actor = await requireAdmin(req);
    const targetId = String(req.params.id);
    const target = await storage.findById(targetId);
    if (target === undefined) {
      throw new AuthError("user_not_found", "user not found", 404);
    }
    const roles = stringList((req.body as { roles?: unknown })?.roles, "roles");
    const updated = await storage.changeUserAccess(target.id, { roles, grantedBy: actor.id });
    res.json({ user: toPublicUser(updated) });
  });

  route("put", "/admin/users/:id/disabled", async (req, res) => {
    await requireAdmin(req);
    const targetId = String(req.params.id);
    const target = await storage.findById(targetId);
    if (target === undefined) {
      throw new AuthError("user_not_found", "user not found", 404);
    }
    const disabled = (req.body as { disabled?: unknown })?.disabled === true;
    const updated = await storage.changeUserAccess(target.id, { disabled });
    res.json({ user: toPublicUser(updated) });
  });

  route("get", "/admin/roles", async (req, res) => {
    await requireAdmin(req);
    res.json({ roles: await storage.listRoles() });
  });

  route("get", "/admin/permissions", async (req, res) => {
    await requireAdmin(req);
    res.json({ permissions: await storage.listPermissions() });
  });

  route("post", "/admin/roles", async (req, res) => {
    await requireAdmin(req);
    const body = (req.body ?? {}) as { name?: unknown; description?: unknown };
    if (typeof body.name !== "string") {
      throw new AuthError("invalid_input", "name is required", 400);
    }
    await storage.createRole(body.name, typeof body.description === "string" ? body.description : "");
    res.status(201).json({ roles: await storage.listRoles() });
  });

  route("put", "/admin/roles/:name", async (req, res) => {
    await requireAdmin(req);
    const body = (req.body ?? {}) as { description?: unknown };
    await storage.updateRole(String(req.params.name), typeof body.description === "string" ? body.description : "");
    res.json({ roles: await storage.listRoles() });
  });

  route("put", "/admin/roles/:name/permissions", async (req, res) => {
    await requireAdmin(req);
    const permissions = stringList((req.body as { permissions?: unknown })?.permissions, "permissions");
    await storage.setRolePermissions(String(req.params.name), permissions);
    res.json({ roles: await storage.listRoles() });
  });
}
