// JWT signing and verification. HS256 (HMAC-SHA256). node:crypto only.

import { createHmac, timingSafeEqual } from "node:crypto";
import { AuthError, invalidToken } from "./errors.js";
import type { JwtClaims } from "./types.js";

/** The only supported algorithm. */
export const HS256 = "HS256";

const HEADER = { alg: HS256, typ: "JWT" } as const;

/** Options for `signJwt`. */
export interface SignOptions {
  /** Token lifetime in seconds. Adds `exp`. Required for a verifiable token. */
  expiresInSeconds?: number;
  issuer?: string;
  audience?: string | string[];
  /** Seconds the token is not valid before. Adds `nbf`. */
  notBeforeSeconds?: number;
  /** Current time in seconds. Defaults to the system clock. */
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
  /** Current time in seconds. Defaults to the system clock. */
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

function hmacSha256(data: string, secret: string): string {
  return base64urlEncode(createHmac("sha256", secret).update(data, "utf8").digest());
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
  const now = options.nowSeconds ?? Math.floor(Date.now() / 1000);

  const payload: JwtClaims = { ...claims, iat: claims.iat ?? now };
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

  const header = base64urlEncode(JSON.stringify(HEADER));
  const body = base64urlEncode(JSON.stringify(payload));
  const signingInput = `${header}.${body}`;
  return `${signingInput}.${hmacSha256(signingInput, secret)}`;
}

function audienceContains(audience: JwtClaims["aud"], want: string): boolean {
  if (typeof audience === "string") {
    return audience === want;
  }
  if (Array.isArray(audience)) {
    return audience.includes(want);
  }
  return false;
}

/** Verify a compact JWT. Returns claims. Throws AuthError on any failure. */
export function verifyJwt(token: string, secret: string, options: VerifyOptions = {}): JwtClaims {
  requireSecret(secret);
  if (typeof token !== "string" || token.length === 0) {
    throw invalidToken("Token must be a non-empty string");
  }

  const parts = token.split(".");
  if (parts.length !== 3) {
    throw invalidToken("Token must have three parts");
  }
  const [headerPart, bodyPart, signaturePart] = parts;

  let header: unknown;
  try {
    header = JSON.parse(base64urlDecode(headerPart).toString("utf8"));
  } catch {
    throw invalidToken("Malformed token header");
  }
  if (typeof header !== "object" || header === null || (header as { alg?: unknown }).alg !== HS256) {
    throw invalidToken("Unsupported token algorithm");
  }

  const signingInput = `${headerPart}.${bodyPart}`;
  const expected = Buffer.from(hmacSha256(signingInput, secret), "utf8");
  const provided = Buffer.from(signaturePart, "utf8");
  if (provided.length !== expected.length || !timingSafeEqual(provided, expected)) {
    throw invalidToken("Bad token signature");
  }

  let claims: JwtClaims;
  try {
    const parsed: unknown = JSON.parse(base64urlDecode(bodyPart).toString("utf8"));
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
      throw new Error("payload is not an object");
    }
    claims = parsed as JwtClaims;
  } catch {
    throw invalidToken("Malformed token payload");
  }

  if (typeof claims.sub !== "string" || claims.sub.length === 0) {
    throw invalidToken("Token is missing subject");
  }

  const now = options.nowSeconds ?? Math.floor(Date.now() / 1000);
  const tolerance = options.clockToleranceSeconds ?? 0;

  if (claims.nbf !== undefined) {
    if (typeof claims.nbf !== "number" || now + tolerance < claims.nbf) {
      throw invalidToken("Token is not valid yet");
    }
  }

  // exp is required. Missing or malformed expiry is rejected.
  if (typeof claims.exp !== "number" || !Number.isFinite(claims.exp)) {
    throw invalidToken("Token expiry is missing or malformed");
  }
  if (now - tolerance >= claims.exp) {
    throw new AuthError("token_expired", "Token has expired", 401);
  }

  if (options.issuer !== undefined && claims.iss !== options.issuer) {
    throw invalidToken("Token issuer mismatch");
  }
  if (options.audience !== undefined && !audienceContains(claims.aud, options.audience)) {
    throw invalidToken("Token audience mismatch");
  }

  return claims;
}
