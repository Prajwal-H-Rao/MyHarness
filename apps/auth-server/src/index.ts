// Public API for @myharness/auth-server.

export { AuthError, invalidInput, invalidToken, type AuthErrorCode } from "./errors.js";
export {
  signJwt,
  verifyJwt,
  base64urlEncode,
  base64urlDecode,
  HS256,
  type SignOptions,
  type VerifyOptions,
} from "./jwt.js";
export {
  hashPassword,
  verifyPassword,
  validatePassword,
  MIN_PASSWORD_LENGTH,
  MAX_PASSWORD_LENGTH,
  BCRYPT_COST,
  BCRYPT_PREFIX,
  needsRehash,
} from "./password.js";
export {
  authorize,
  can,
  hasRole,
  permissionsFor,
  knownRole,
  DEFAULT_ROLE_PERMISSIONS,
  DEFAULT_ROLE,
  SUPERUSER_ROLE,
  PERMISSIONS,
  type Permission,
  type Requirement,
} from "./authorization.js";
export { normalizeEmail, validateEmail } from "./email.js";
export type { OAuthProfile } from "./oauth.js";
export {
  createAuthServer,
  constantTimeEqual,
  ADMIN_PERMISSION,
  type TokenResponse,
} from "./server.js";
export {
  resolveConfig,
  loadDotEnv,
  DEV_JWT_SECRET,
  DEFAULT_TOKEN_TTL_SECONDS,
  DEFAULT_REFRESH_TTL_SECONDS,
  type AuthConfig,
  type AuthServerOptions,
} from "./config.js";
export {
  extractBearerToken,
  optionalBearerToken,
  cors,
  sendError,
  errorHandler,
  KnownRoutes,
} from "./middleware.js";
export type { AuthUser, StoredUser, Role, JwtClaims } from "./types.js";
export {
  MemoryStorage,
} from "./storage/memory-rbac.js";
export { PostgresStorage } from "./storage/postgres-rbac.js";
export { createStorage, migrate, type StorageSettings, type StorageHandle } from "./storage/index.js";
export {
  StorageError,
  STORAGE_ERRORS,
  toPublicUser,
  cloneUser,
  type Storage,
  type UserRecord,
  type RoleRecord,
  type PermissionRecord,
  type PublicUser,
  type OAuthAccount,
  type RotatedRefresh,
} from "./storage/types.js";
