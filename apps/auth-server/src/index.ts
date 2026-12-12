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
export {
  UserStore,
  toPublicUser,
  normalizeEmail,
  validateEmail,
  type RegisterInput,
} from "./users.js";
export { RefreshStore, RefreshError } from "./refresh.js";
export { parseRoles, rolesOrDefault } from "./roles.js";
export type { OAuthProfile } from "./oauth.js";
export {
  createAuthServer,
  configFor,
  constantTimeEqual,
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
