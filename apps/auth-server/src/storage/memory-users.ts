// In-memory user layer. Base of the memory storage chain.

import { randomBytes } from "node:crypto";
import { DEFAULT_ROLE } from "../authorization.js";
import { normalizeEmail, validateEmail } from "../email.js";
import { DUMMY_HASH, hashPassword, validatePassword, verifyPassword } from "../password.js";
import { StorageError, STORAGE_ERRORS, cloneUser, type RegisterInput, type UserRecord } from "./types.js";

/** A user map shared by the memory adapter layers. */
export class MemoryUserLayer {
  protected users = new Map<string, UserRecord>();

  /** Register a password account. Default role only. */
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
    if (this.findByEmailSync(email) !== undefined) {
      throw new StorageError(STORAGE_ERRORS.userExists);
    }
    const user: UserRecord = {
      id: randomBytes(16).toString("hex"),
      email,
      name,
      passwordHash,
      roles: [DEFAULT_ROLE],
      createdAt: new Date().toISOString(),
      oauthAccounts: [],
    };
    this.users.set(user.id, user);
    return cloneUser(user);
  }

  /** Find by id. */
  async findById(id: string): Promise<UserRecord | undefined> {
    const user = this.users.get(id);
    return user === undefined ? undefined : cloneUser(user);
  }

  /** Find by normalized email. */
  async findByEmail(email: string): Promise<UserRecord | undefined> {
    const user = this.findByEmailSync(normalizeEmail(email));
    return user === undefined ? undefined : cloneUser(user);
  }

  /** Check email and password. Reject disabled accounts. */
  async verifyCredentials(email: string, password: string): Promise<UserRecord> {
    const user = this.findByEmailSync(normalizeEmail(email));
    const hash = user !== undefined && user.passwordHash !== "" ? user.passwordHash : DUMMY_HASH;
    const ok = await verifyPassword(password, hash);
    if (user === undefined || user.passwordHash === "" || !ok || user.disabledAt !== undefined) {
      throw new StorageError(STORAGE_ERRORS.invalidCredentials);
    }
    return cloneUser(user);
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

    for (const user of this.users.values()) {
      if (user.oauthAccounts.some((a) => a.provider === profile.provider && a.providerAccountId === profile.providerUserId)) {
        return cloneUser(user);
      }
    }
    if (email !== "") {
      const existing = this.findByEmailSync(email);
      if (existing !== undefined) {
        if (!existing.oauthAccounts.some((a) => a.provider === profile.provider && a.providerAccountId === profile.providerUserId)) {
          existing.oauthAccounts.push({ provider: profile.provider, providerAccountId: profile.providerUserId });
        }
        return cloneUser(existing);
      }
    }
    const user: UserRecord = {
      id: randomBytes(16).toString("hex"),
      email,
      name,
      passwordHash: "",
      roles: [DEFAULT_ROLE],
      createdAt: new Date().toISOString(),
      oauthAccounts: [{ provider: profile.provider, providerAccountId: profile.providerUserId }],
    };
    this.users.set(user.id, user);
    return cloneUser(user);
  }

  /** List public-safe user records. */
  async listUsers(): Promise<UserRecord[]> {
    return [...this.users.values()].map(cloneUser);
  }

  protected findByEmailSync(email: string): UserRecord | undefined {
    for (const user of this.users.values()) {
      if (user.email === email) {
        return user;
      }
    }
    return undefined;
  }
}
