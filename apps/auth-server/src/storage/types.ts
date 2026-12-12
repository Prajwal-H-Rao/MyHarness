// Storage contracts. Implemented by an in-memory adapter (tests/dev) and PostgreSQL.

/** A linked OAuth identity. */
export interface OAuthAccount {
  provider: string;
  providerAccountId: string;
}

/** A stored user. Secrets never leave the server. */
export interface UserRecord {
  id: string;
  /** Normalized lowercase. May be empty for OAuth-only users. */
  email: string;
  name: string;
  /** Empty for OAuth-only users. */
  passwordHash: string;
  roles: string[];
  createdAt: string;
  disabledAt?: string;
  oauthAccounts: OAuthAccount[];
}

/** A role and its permission grants. */
export interface RoleRecord {
  name: string;
  description: string;
  isSystem: boolean;
  permissions: string[];
}

/** A permission catalog entry. */
export interface PermissionRecord {
  key: string;
  description: string;
}

/** Public user view. No secrets. */
export interface PublicUser {
  id: string;
  email: string;
  name: string;
  roles: string[];
  createdAt: string;
  disabled: boolean;
}

/** Input for registration. */
export interface RegisterInput {
  email: string;
  password: string;
  name?: string;
}

/** Authorization requirement. Empty fields are not checked. */
export interface Requirement {
  role?: string;
  permission?: string;
}

/** Rotated refresh token result. */
export interface RotatedRefresh {
  userId: string;
  refreshToken: string;
}

/** Storage errors. */
export const STORAGE_ERRORS = {
  userExists: "user already exists",
  invalidInput: "invalid input",
  invalidCredentials: "invalid credentials",
  invalidRefresh: "invalid refresh token",
  forbidden: "forbidden",
  conflict: "conflict",
  roleExists: "role already exists",
  notFound: "not found",
} as const;

/** Error with a stable kind. */
export class StorageError extends Error {
  readonly kind: string;
  constructor(kind: string, message?: string) {
    super(message ?? kind);
    this.name = "StorageError";
    this.kind = kind;
  }
}

/** User, refresh-token, and RBAC storage. */
export interface Storage {
  // Users.
  register(input: RegisterInput): Promise<UserRecord>;
  findById(id: string): Promise<UserRecord | undefined>;
  findByEmail(email: string): Promise<UserRecord | undefined>;
  verifyCredentials(email: string, password: string): Promise<UserRecord>;
  oauthLogin(profile: {
    provider: string;
    providerUserId: string;
    email: string;
    name: string;
    emailVerified: boolean;
  }): Promise<UserRecord>;
  listUsers(): Promise<UserRecord[]>;
  changeUserAccess(
    userId: string,
    change: { roles?: string[]; disabled?: boolean; grantedBy?: string },
  ): Promise<UserRecord>;

  // Refresh tokens.
  issueRefresh(userId: string, ttlSeconds: number, familyId?: string): Promise<string>;
  rotateRefresh(token: string, ttlSeconds: number): Promise<RotatedRefresh>;
  revokeRefresh(token: string): Promise<void>;
  revokeAllRefresh(userId: string): Promise<void>;

  // RBAC.
  listRoles(): Promise<RoleRecord[]>;
  createRole(name: string, description: string): Promise<void>;
  updateRole(name: string, description: string): Promise<void>;
  setRolePermissions(name: string, permissions: string[]): Promise<void>;
  listPermissions(): Promise<PermissionRecord[]>;
  hasPermission(roles: string[], permission: string): Promise<boolean>;
  countAdmins(): Promise<number>;
}

/** Convert a record to a public view. */
export function toPublicUser(user: UserRecord): PublicUser {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    roles: [...user.roles],
    createdAt: user.createdAt,
    disabled: user.disabledAt !== undefined,
  };
}

/** Copy a user. Avoid shared mutable arrays. */
export function cloneUser(user: UserRecord): UserRecord {
  return {
    ...user,
    roles: [...user.roles],
    oauthAccounts: user.oauthAccounts.map((a) => ({ ...a })),
  };
}
