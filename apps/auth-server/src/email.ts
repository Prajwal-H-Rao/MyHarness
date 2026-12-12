// Email normalization and validation.

import { AuthError, invalidInput } from "./errors.js";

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

/** Re-throw a storage error as an AuthError. */
export function authError(kind: string, message?: string): AuthError {
  switch (kind) {
    case "user already exists":
      return new AuthError("user_exists", "An account with this email already exists", 409);
    case "invalid credentials":
      return new AuthError("invalid_credentials", "email or password is incorrect", 401);
    case "invalid refresh token":
      return new AuthError("invalid_refresh_token", "invalid refresh token", 401);
    case "forbidden":
      return new AuthError("forbidden", "forbidden", 403);
    case "role already exists":
      return new AuthError("role_exists", "A role with this name already exists", 409);
    case "conflict":
      return new AuthError("forbidden", message ?? "conflict", 409);
    case "not found":
      return new AuthError("user_not_found", "not found", 404);
    default:
      return new AuthError("invalid_input", message ?? kind, 400);
  }
}
