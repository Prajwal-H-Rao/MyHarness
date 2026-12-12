// Shared types for the auth server.

/** A role name. Roles carry permissions. */
export type Role = string;

/** A user record without secrets. */
export interface AuthUser {
  id: string;
  email: string;
  name: string;
  roles: Role[];
  createdAt: string;
}

/** A user record with the password hash. Never send this to a client. */
export interface StoredUser extends AuthUser {
  passwordHash: string;
  oauthProvider?: string;
  oauthId?: string;
}

/** Claims carried inside a signed token. */
export interface JwtClaims {
  /** Subject. The user id. */
  sub: string;
  email?: string;
  name?: string;
  roles?: Role[];
  iss?: string;
  aud?: string | string[];
  /** Issued at. Seconds since the Unix epoch. */
  iat?: number;
  /** Not valid before. Seconds since the Unix epoch. */
  nbf?: number;
  /** Expiry. Seconds since the Unix epoch. Required on verify. */
  exp?: number;
  [key: string]: unknown;
}
