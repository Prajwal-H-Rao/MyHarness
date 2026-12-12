// User store. Registration, credential check, persistence.
// In-memory or JSON file. Atomic save. Serialized writes.

import { randomBytes } from "node:crypto";
import { mkdir, readFile, rename, writeFile, chmod } from "node:fs/promises";
import { dirname } from "node:path";
import { AuthError, invalidInput } from "./errors.js";
import { DEFAULT_ROLE } from "./authorization.js";
import { DUMMY_HASH, hashPassword, needsRehash, validatePassword, verifyPassword } from "./password.js";
import { parseRoles, rolesOrDefault } from "./roles.js";
import type { AuthUser, StoredUser } from "./types.js";
import type { OAuthProfile } from "./oauth.js";

/** Input for `UserStore.register`. */
export interface RegisterInput {
  email: string;
  password: string;
  name?: string;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Trim and lowercase an email. */
export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

/** Validate an email. Throws AuthError. Returns the normalized value. */
export function validateEmail(email: string): string {
  if (typeof email !== "string" || email.trim().length === 0) {
    throw invalidInput("email is required");
  }
  const normalized = normalizeEmail(email);
  if (normalized.length > 254 || !EMAIL_PATTERN.test(normalized)) {
    throw invalidInput("email is not valid");
  }
  return normalized;
}

/** Remove secrets from a user record. */
export function toPublicUser(user: StoredUser): AuthUser {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    roles: [...user.roles],
    createdAt: user.createdAt,
  };
}

function cloneUser(user: StoredUser): StoredUser {
  return { ...user, roles: [...user.roles] };
}

/** Store users. Persists to a JSON file when `filePath` is set. */
export class UserStore {
  private users = new Map<string, StoredUser>();
  private saveChain: Promise<void> = Promise.resolve();
  private readonly filePath?: string;

  constructor(filePath?: string) {
    this.filePath = filePath;
  }

  /** Load users from disk. Missing file starts empty. Validates entries. */
  async load(): Promise<void> {
    if (this.filePath === undefined) {
      return;
    }
    let raw: string;
    try {
      raw = await readFile(this.filePath, "utf8");
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") {
        return;
      }
      throw error;
    }
    const parsed: unknown = JSON.parse(raw);
    if (parsed === null) {
      // A null store file means an empty store.
      this.users = new Map();
      return;
    }
    if (!Array.isArray(parsed)) {
      throw new Error("User store file must contain a JSON array");
    }

    const users = new Map<string, StoredUser>();
    const seenEmails = new Set<string>();
    for (const entry of parsed) {
      if (entry === null || typeof entry !== "object") {
        continue;
      }
      const record = entry as Record<string, unknown>;
      const email = typeof record.email === "string" ? normalizeEmail(record.email) : "";
      const id = typeof record.id === "string" ? record.id : "";
      // A user needs an id and a password hash, or an OAuth link.
      const passwordHash = typeof record.passwordHash === "string" ? record.passwordHash : "";
      const oauthProvider = typeof record.oauthProvider === "string" ? record.oauthProvider : "";
      if (id === "" || (passwordHash === "" && oauthProvider === "")) {
        continue;
      }
      if (email !== "") {
        try {
          validateEmail(email);
        } catch {
          continue;
        }
        if (seenEmails.has(email)) {
          continue; // Keep first duplicate email.
        }
      }
      if (users.has(id)) {
        continue; // Keep first duplicate id.
      }
      const roles = rolesOrDefault(parseRoles(record.roles));
      const user: StoredUser = {
        id,
        email,
        name: typeof record.name === "string" ? record.name : email,
        roles,
        createdAt: typeof record.createdAt === "string" ? record.createdAt : new Date(0).toISOString(),
        passwordHash,
      };
      if (oauthProvider !== "") {
        user.oauthProvider = oauthProvider;
        user.oauthId = typeof record.oauthId === "string" ? record.oauthId : "";
      }
      if (email !== "") {
        seenEmails.add(email);
      }
      users.set(id, user);
    }
    this.users = users;
  }

  /** Save users to disk. Atomic. Serialized. No-op for in-memory store. */
  async save(): Promise<void> {
    if (this.filePath === undefined) {
      return;
    }
    const run = this.saveChain.then(() => this.writeSnapshot());
    // Keep the chain alive after a failure.
    this.saveChain = run.catch(() => undefined);
    return run;
  }

  private async writeSnapshot(): Promise<void> {
    if (this.filePath === undefined) {
      return;
    }
    const data = JSON.stringify([...this.users.values()], null, 2);
    await mkdir(dirname(this.filePath), { recursive: true, mode: 0o700 });
    const tmp = `${this.filePath}.${process.pid}.${randomBytes(8).toString("hex")}.tmp`;
    await writeFile(tmp, data, { encoding: "utf8", mode: 0o600 });
    await chmod(tmp, 0o600).catch(() => undefined);
    await rename(tmp, this.filePath);
    await chmod(this.filePath, 0o600).catch(() => undefined);
  }

  /** Register a new user. Reject duplicate email. Assign the default role. */
  async register(input: RegisterInput): Promise<AuthUser> {
    if (typeof input !== "object" || input === null) {
      throw invalidInput("Request body must be an object");
    }
    const email = validateEmail(input.email);
    try {
      validatePassword(input.password);
    } catch (error) {
      throw invalidInput((error as Error).message);
    }
    const name =
      typeof input.name === "string" && input.name.trim().length > 0 ? input.name.trim() : email;

    // Hash first. Then check + insert without yielding. No duplicate race.
    const passwordHash = await hashPassword(input.password);

    if (this.findByEmailSync(email) !== undefined) {
      throw new AuthError("user_exists", "An account with this email already exists", 409);
    }
    const user: StoredUser = {
      id: randomBytes(16).toString("hex"),
      email,
      name,
      roles: [DEFAULT_ROLE],
      createdAt: new Date().toISOString(),
      passwordHash,
    };
    this.users.set(user.id, user);

    try {
      await this.save();
    } catch (error) {
      this.users.delete(user.id); // Roll back.
      throw error;
    }
    return toPublicUser(user);
  }

  /** Find a user by email. */
  async findByEmail(email: string): Promise<StoredUser | undefined> {
    return this.findByEmailSync(normalizeEmail(email));
  }

  /** Find a user by id. */
  async findById(id: string): Promise<StoredUser | undefined> {
    return this.users.get(id);
  }

  /** Check email and password. Throws invalid_credentials. */
  async verifyCredentials(email: string, password: string): Promise<StoredUser> {
    const user = this.findByEmailSync(normalizeEmail(email));
    // Run a hash check even for unknown or OAuth-only users. Keep timing flat.
    const hash = user !== undefined && user.passwordHash !== "" ? user.passwordHash : DUMMY_HASH;
    const ok = await verifyPassword(password, hash);
    if (user === undefined || user.passwordHash === "" || !ok) {
      throw new AuthError("invalid_credentials", "email or password is incorrect", 401);
    }
    if (needsRehash(user.passwordHash)) {
      // Upgrade legacy hashes on successful login.
      user.passwordHash = await hashPassword(password);
      await this.save();
    }
    return user;
  }

  /** Find or create a user for an OAuth profile. Link only by verified email. */
  async oauthLogin(profile: OAuthProfile): Promise<StoredUser> {
    if (profile.provider === "" || profile.providerUserId === "") {
      throw new AuthError("invalid_input", "oauth profile incomplete", 400);
    }
    let email = normalizeEmail(profile.email ?? "");
    if (email !== "") {
      try {
        validateEmail(email);
      } catch {
        email = ""; // Optional for OAuth. Drop invalid.
      }
    }
    // Only a verified email may link to an existing account.
    if (!profile.emailVerified) {
      email = "";
    }
    const name =
      (profile.name ?? "").trim() !== ""
        ? (profile.name ?? "").trim()
        : email !== ""
          ? email
          : profile.providerUserId;

    // Existing OAuth account.
    for (const user of this.users.values()) {
      if (user.oauthProvider === profile.provider && user.oauthId === profile.providerUserId) {
        return cloneUser(user);
      }
    }
    // Link to an existing account by verified email.
    if (email !== "") {
      const existing = this.findByEmailSync(email);
      if (existing !== undefined) {
        if (existing.oauthProvider === undefined || existing.oauthProvider === "") {
          existing.oauthProvider = profile.provider;
          existing.oauthId = profile.providerUserId;
          await this.save();
        }
        return cloneUser(existing);
      }
    }
    // New OAuth-only account. No password.
    const user: StoredUser = {
      id: randomBytes(16).toString("hex"),
      email,
      name,
      roles: [DEFAULT_ROLE],
      createdAt: new Date().toISOString(),
      passwordHash: "",
      oauthProvider: profile.provider,
      oauthId: profile.providerUserId,
    };
    this.users.set(user.id, user);
    try {
      await this.save();
    } catch (error) {
      this.users.delete(user.id);
      throw error;
    }
    return cloneUser(user);
  }

  /** List users without secrets. */
  async list(): Promise<AuthUser[]> {
    return [...this.users.values()].map(toPublicUser);
  }

  private findByEmailSync(email: string): StoredUser | undefined {
    for (const user of this.users.values()) {
      if (user.email === email) {
        return user;
      }
    }
    return undefined;
  }
}
