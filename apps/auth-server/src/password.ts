// Password hashing. Primary: bcryptjs. Legacy verify: PBKDF2-SHA256.
// bcrypt truncates input at 72 bytes, so hash a SHA-256 pre-hash instead.

import bcrypt from "bcryptjs";
import { createHash, pbkdf2, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const pbkdf2Async = promisify(pbkdf2) as (
  password: string,
  salt: Buffer,
  iterations: number,
  keylen: number,
  digest: string,
) => Promise<Buffer>;

/** bcrypt cost. Higher is slower. 12 is a good default. */
export const BCRYPT_COST = 12;

/** Stored-hash prefix. Distinguishes bcrypt from legacy PBKDF2. */
export const BCRYPT_PREFIX = "bcrypt$";

/** Legacy PBKDF2 format prefix. Verify-only. */
const LEGACY_FORMAT = "pbkdf2-sha256";

/** Shortest accepted password. */
export const MIN_PASSWORD_LENGTH = 8;

/** Longest accepted password. Guards against abuse. */
export const MAX_PASSWORD_LENGTH = 1024;

/** Pre-hash. Base64 SHA-256. Fits bcrypt's 72-byte limit. */
function prehash(password: string): string {
  return createHash("sha256").update(password, "utf8").digest("base64");
}

/** Hash a password. Returns `bcrypt$<hash>`. */
export async function hashPassword(password: string): Promise<string> {
  if (typeof password !== "string" || password.length === 0) {
    throw new Error("Password must be a non-empty string");
  }
  const hash = await bcrypt.hash(prehash(password), BCRYPT_COST);
  return BCRYPT_PREFIX + hash;
}

/** Check a password. Accepts bcrypt and legacy PBKDF2 hashes. */
export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  if (typeof password !== "string" || typeof stored !== "string") {
    return false;
  }
  if (stored.startsWith(BCRYPT_PREFIX)) {
    try {
      return await bcrypt.compare(prehash(password), stored.slice(BCRYPT_PREFIX.length));
    } catch {
      return false;
    }
  }
  return verifyLegacy(password, stored);
}

/** True when the stored hash should be upgraded to bcrypt on next login. */
export function needsRehash(stored: string): boolean {
  return !stored.startsWith(BCRYPT_PREFIX);
}

/** Verify a legacy PBKDF2-SHA256 hash. */
async function verifyLegacy(password: string, stored: string): Promise<boolean> {
  const parts = stored.split("$");
  if (parts.length !== 4 || parts[0] !== LEGACY_FORMAT) {
    return false;
  }
  const iterations = Number(parts[1]);
  if (!Number.isInteger(iterations) || iterations <= 0 || iterations > 10_000_000) {
    return false;
  }
  let salt: Buffer;
  let expected: Buffer;
  try {
    salt = Buffer.from(parts[2], "base64");
    expected = Buffer.from(parts[3], "base64");
  } catch {
    return false;
  }
  if (salt.length === 0 || expected.length === 0) {
    return false;
  }
  let derived: Buffer;
  try {
    derived = await pbkdf2Async(password, salt, iterations, expected.length, "sha256");
  } catch {
    return false;
  }
  if (derived.length !== expected.length) {
    return false;
  }
  return timingSafeEqual(derived, expected);
}

/** Validate password length. Throws an Error with a message. */
export function validatePassword(password: string): void {
  if (typeof password !== "string" || password.length === 0) {
    throw new Error("password is required");
  }
  if (password.length < MIN_PASSWORD_LENGTH) {
    throw new Error(`password must be at least ${MIN_PASSWORD_LENGTH} characters`);
  }
  if (password.length > MAX_PASSWORD_LENGTH) {
    throw new Error(`password must be at most ${MAX_PASSWORD_LENGTH} characters`);
  }
}

/** A valid bcrypt hash for unknown users. Keeps timing flat. Not a real password. */
export const DUMMY_HASH =
  "bcrypt$$2b$12$887.ub9ZcnP7l4kSctrEX.WWRrqzIXWlwF2TRTX3mTCyULdX2Ezea";
