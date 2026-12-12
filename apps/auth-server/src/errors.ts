// Error type for all auth failures.

/** Stable machine-readable error codes. */
export type AuthErrorCode =
  | "invalid_token"
  | "token_expired"
  | "invalid_credentials"
  | "invalid_input"
  | "user_exists"
  | "user_not_found"
  | "forbidden"
  | "unauthorized"
  | "not_found"
  | "method_not_allowed"
  | "payload_too_large"
  | "invalid_refresh_token"
  | "role_exists";

/** Error with an HTTP status and a stable code. */
export class AuthError extends Error {
  readonly code: AuthErrorCode;
  readonly status: number;

  constructor(code: AuthErrorCode, message: string, status: number) {
    super(message);
    this.name = "AuthError";
    this.code = code;
    this.status = status;
  }
}

/** Make an invalid-input error. */
export function invalidInput(message: string): AuthError {
  return new AuthError("invalid_input", message, 400);
}

/** Make an invalid-token error. */
export function invalidToken(message: string): AuthError {
  return new AuthError("invalid_token", message, 401);
}
