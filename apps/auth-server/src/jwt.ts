// JWT signing and verification. HS256 only. Uses jsonwebtoken.

import jwt from "jsonwebtoken";
import { AuthError, invalidToken } from "./errors.js";
import type { JwtClaims } from "./types.js";

/** The only supported algorithm. */
export const HS256 = "HS256";

/** Options for `signJwt`. */
export interface SignOptions {
  /** Token lifetime in seconds. Adds `exp`. Required for a verifiable token. */
  expiresInSeconds?: number;
  issuer?: string;
  audience?: string | string[];
  /** Seconds the token is not valid before. Adds `nbf`. */
  notBeforeSeconds?: number;
  /** Current time in seconds. Must be non-zero. Defaults to the system clock. */
  nowSeconds?: number;
}

/** Options for `verifyJwt`. */
export interface VerifyOptions {
  /** Required `iss` value. */
  issuer?: string;
  /** Required `aud` value. */
  audience?: string;
  /** Clock skew allowance in seconds. */
  clockToleranceSeconds?: number;
  /** Current time in seconds. Must be non-zero. Defaults to the system clock. */
  nowSeconds?: number;
}

/** Base64url encode without padding. */
export function base64urlEncode(input: Buffer | string): string {
  const buffer = typeof input === "string" ? Buffer.from(input, "utf8") : input;
  return buffer.toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

/** Decode base64url. Throws on malformed input. */
export function base64urlDecode(input: string): Buffer {
  if (!/^[A-Za-z0-9_-]*$/.test(input)) {
    throw invalidToken("Malformed base64url in token");
  }
  const padded = input + "=".repeat((4 - (input.length % 4)) % 4);
  return Buffer.from(padded.replace(/-/g, "+").replace(/_/g, "/"), "base64");
}

// jsonwebtoken treats 0 as unset (`x || now`). Reject 0 instead of silently
// using the real clock.
function checkNow(nowSeconds?: number): void {
  // Reject 0 (treated as unset) and non-finite values (NaN, Infinity).
  if (nowSeconds !== undefined && (!Number.isFinite(nowSeconds) || nowSeconds === 0)) {
    throw new Error("nowSeconds must be a finite non-zero number");
  }
}

function requireSecret(secret: string): string {
  if (typeof secret !== "string" || secret.length === 0) {
    throw new Error("JWT secret must be a non-empty string");
  }
  return secret;
}

/** Sign claims. Returns a compact JWT. */
export function signJwt(claims: JwtClaims, secret: string, options: SignOptions = {}): string {
  requireSecret(secret);
  checkNow(options.nowSeconds);
  const now = options.nowSeconds ?? Math.floor(Date.now() / 1000);

  const payload: JwtClaims = { ...claims };
  if (payload.iat === undefined) {
    payload.iat = now;
  }
  if (options.expiresInSeconds !== undefined) {
    payload.exp = now + options.expiresInSeconds;
  }
  if (options.notBeforeSeconds !== undefined) {
    payload.nbf = now + options.notBeforeSeconds;
  }
  if (options.issuer !== undefined) {
    payload.iss = options.issuer;
  }
  if (options.audience !== undefined) {
    payload.aud = options.audience;
  }

  return jwt.sign(payload, secret, { algorithm: "HS256" });
}

/** Verify a compact JWT. Returns claims. Throws AuthError on any failure. */
export function verifyJwt(token: string, secret: string, options: VerifyOptions = {}): JwtClaims {
  requireSecret(secret);
  checkNow(options.nowSeconds);
  if (typeof token !== "string" || token.length === 0) {
    throw invalidToken("Token must be a non-empty string");
  }

  let decoded: string | jwt.JwtPayload;
  try {
    decoded = jwt.verify(token, secret, {
      // Reject alg=none and every algorithm except HS256.
      algorithms: [HS256],
      issuer: options.issuer,
      audience: options.audience,
      clockTolerance: options.clockToleranceSeconds,
      clockTimestamp: options.nowSeconds,
    });
  } catch (error) {
    if (error instanceof jwt.TokenExpiredError) {
      throw new AuthError("token_expired", "Token has expired", 401);
    }
    throw invalidToken("Invalid token");
  }

  if (typeof decoded !== "object" || decoded === null) {
    throw invalidToken("Malformed token payload");
  }
  const claims = decoded as JwtClaims;

  if (typeof claims.sub !== "string" || claims.sub.length === 0) {
    throw invalidToken("Token is missing subject");
  }
  // exp is required. Missing or malformed expiry is rejected.
  if (typeof claims.exp !== "number" || !Number.isFinite(claims.exp)) {
    throw invalidToken("Token expiry is missing or malformed");
  }
  return claims;
}
