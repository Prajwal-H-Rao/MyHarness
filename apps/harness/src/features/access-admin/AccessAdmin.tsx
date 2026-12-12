"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Button, Input } from "@prajwalrao/me-wi";

interface AdminUser {
  id: string;
  email: string;
  name: string;
  roles: string[];
  disabled: boolean;
}

interface AdminRole {
  name: string;
  description: string;
  isSystem: boolean;
  permissions: string[];
}

interface AdminPermission {
  key: string;
  description: string;
}

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`/api/admin${path}`, {
    headers: { "content-type": "application/json" },
    ...init,
  });
  const data = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
  if (!res.ok) {
    throw new Error(data.error?.message ?? `Request failed (${res.status})`);
  }
  return data as T;
}

// Access management. Users, roles, grants. Requires auth:admin.
export function AccessAdmin() {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [roles, setRoles] = useState<AdminRole[]>([]);
  const [permissions, setPermissions] = useState<AdminPermission[]>([]);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [roleDraft, setRoleDraft] = useState({ name: "", description: "" });
  const [editing, setEditing] = useState<string>("");
  const [grantDraft, setGrantDraft] = useState<string[]>([]);
  const [grantDescription, setGrantDescription] = useState("");

  const load = useCallback(async () => {
    try {
      const [u, r, p] = await Promise.all([
        api<{ users: AdminUser[] }>("/users"),
        api<{ roles: AdminRole[] }>("/roles"),
        api<{ permissions: AdminPermission[] }>("/permissions"),
      ]);
      setUsers(u.users);
      setRoles(r.roles);
      setPermissions(p.permissions);
      setError("");
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function act(message: string, run: () => Promise<unknown>): Promise<void> {
    try {
      await run();
      setStatus(message);
      setError("");
      await load();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  async function saveUserRoles(user: AdminUser, roles: string[]): Promise<void> {
    await act("Roles updated.", () =>
      api(`/users/${user.id}/roles`, { method: "PUT", body: JSON.stringify({ roles }) }),
    );
  }

  async function saveDisabled(user: AdminUser, disabled: boolean): Promise<void> {
    await act(disabled ? "User disabled." : "User enabled.", () =>
      api(`/users/${user.id}/disabled`, { method: "PUT", body: JSON.stringify({ disabled }) }),
    );
  }

  async function createRole(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    await act("Role created.", () =>
      api("/roles", { method: "POST", body: JSON.stringify(roleDraft) }),
    );
    setRoleDraft({ name: "", description: "" });
  }

  async function saveGrants(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (editing === "") return;
    await act("Role saved.", async () => {
      await api(`/roles/${encodeURIComponent(editing)}`, {
        method: "PUT",
        body: JSON.stringify({ description: grantDescription }),
      });
      await api(`/roles/${encodeURIComponent(editing)}/permissions`, {
        method: "PUT",
        body: JSON.stringify({ permissions: grantDraft }),
      });
    });
    setEditing("");
  }

  return (
    <div className="access-admin">
      <p aria-live="polite" className="access-status" role="status">{status}</p>
      {error !== "" && <p className="access-error" role="alert">{error}</p>}

      <section aria-labelledby="users-title" className="access-section">
        <h2 id="users-title">Users</h2>
        <table className="access-table">
          <thead>
            <tr><th>Email</th><th>Roles</th><th>Disabled</th><th>Actions</th></tr>
          </thead>
          <tbody>
            {users.map((user) => (
              <tr key={user.id}>
                <td>{user.email || user.name || user.id}</td>
                <td>
                  <label className="access-inline" htmlFor={`roles-${user.id}`}>Roles for {user.email || user.id}</label>
                  <select
                    aria-label={`Roles for ${user.email || user.id}`}
                    id={`roles-${user.id}`}
                    multiple
                    onChange={(e) => void saveUserRoles(user, Array.from(e.target.selectedOptions, (o) => o.value))}
                    value={user.roles}
                  >
                    {roles.map((role) => <option key={role.name} value={role.name}>{role.name}</option>)}
                  </select>
                </td>
                <td>{user.disabled ? "yes" : "no"}</td>
                <td>
                  <Button
                    onClick={() => void saveDisabled(user, !user.disabled)}
                    size="s"
                    type="button"
                    variant="outline"
                  >
                    {user.disabled ? "Enable" : "Disable"}
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section aria-labelledby="roles-title" className="access-section">
        <h2 id="roles-title">Roles</h2>
        <table className="access-table">
          <thead><tr><th>Role</th><th>Description</th><th>Permissions</th><th>Actions</th></tr></thead>
          <tbody>
            {roles.map((role) => (
              <tr key={role.name}>
                <td>{role.name}</td>
                <td>{role.description}</td>
                <td>{role.permissions.join(", ") || "none"}</td>
                <td>
                  <Button
                    onClick={() => {
                      setEditing(role.name);
                      setGrantDraft(role.permissions);
                      setGrantDescription(role.description);
                    }}
                    size="s"
                    type="button"
                    variant="outline"
                  >
                    Edit grants
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <form className="access-form" onSubmit={(e) => void createRole(e)}>
          <h3>Create role</h3>
          <label htmlFor="role-name">Name</label>
          <Input
            id="role-name"
            onChange={(e) => setRoleDraft((d) => ({ ...d, name: e.target.value }))}
            required
            size="m"
            value={roleDraft.name}
          />
          <label htmlFor="role-description">Description</label>
          <Input
            id="role-description"
            onChange={(e) => setRoleDraft((d) => ({ ...d, description: e.target.value }))}
            size="m"
            value={roleDraft.description}
          />
          <Button size="m" type="submit" variant="solid">Create role</Button>
        </form>

        {editing !== "" && (
          <form className="access-form" onSubmit={(e) => void saveGrants(e)}>
            <h3>Permissions for {editing}</h3>
            <label htmlFor="grant-description">Description</label>
            <Input
              id="grant-description"
              onChange={(e) => setGrantDescription(e.target.value)}
              size="m"
              value={grantDescription}
            />
            <fieldset>
              <legend>Permission grants</legend>
              {permissions.map((permission) => (
                <label className="access-check" key={permission.key}>
                  <input
                    checked={grantDraft.includes(permission.key)}
                    onChange={(e) =>
                      setGrantDraft((draft) =>
                        e.target.checked
                          ? [...draft, permission.key]
                          : draft.filter((k) => k !== permission.key),
                      )
                    }
                    type="checkbox"
                  />
                  {permission.key}
                </label>
              ))}
            </fieldset>
            <Button size="m" type="submit" variant="solid">Save permissions</Button>
            <Button onClick={() => setEditing("")} size="m" type="button" variant="ghost">Cancel</Button>
          </form>
        )}
      </section>
    </div>
  );
}
