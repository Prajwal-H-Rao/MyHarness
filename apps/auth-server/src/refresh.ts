// Refresh token store. Rotation with reuse detection.
// Raw tokens are never stored. Only sha256 hashes.

import { createHash, randomBytes } from "node:crypto";

const TOKEN_BYTES = 32;

/** A stored refresh token record. */
interface RefreshRecord {
  tokenHash: string;
  userId: string;
  familyId: string;
  issuedAt: number;
  expiresAt: number;
  revoked: boolean;
}

function hashToken(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

function randomToken(): string {
  return randomBytes(TOKEN_BYTES).toString("hex");
}

/** Error for an unknown, expired, or revoked refresh token. */
export class RefreshError extends Error {
  constructor(message = "invalid refresh token") {
    super(message);
    this.name = "RefreshError";
  }
}

/** Holds refresh tokens. In-memory. */
export class RefreshStore {
  private readonly records = new Map<string, RefreshRecord>();

  /** Create a refresh token. Returns the raw token. Stores only the hash. */
  issue(userId: string, ttlSeconds: number, familyId = ""): string {
    const token = randomToken();
    const family = familyId === "" ? randomToken() : familyId;
    const now = Date.now();
    this.records.set(hashToken(token), {
      tokenHash: hashToken(token),
      userId,
      familyId: family,
      issuedAt: now,
      expiresAt: now + ttlSeconds * 1000,
      revoked: false,
    });
    return token;
  }

  /** Verify, revoke, and reissue. Reuse of a revoked token revokes the family. */
  rotate(token: string, ttlSeconds: number): { userId: string; refreshToken: string } {
    const record = this.records.get(hashToken(token));
    if (record === undefined) {
      throw new RefreshError();
    }
    if (record.revoked) {
      this.revokeFamily(record.familyId);
      throw new RefreshError();
    }
    if (Date.now() > record.expiresAt) {
      record.revoked = true;
      throw new RefreshError();
    }

    record.revoked = true;
    const newToken = randomToken();
    const now = Date.now();
    this.records.set(hashToken(newToken), {
      tokenHash: hashToken(newToken),
      userId: record.userId,
      familyId: record.familyId,
      issuedAt: now,
      expiresAt: now + ttlSeconds * 1000,
      revoked: false,
    });
    return { userId: record.userId, refreshToken: newToken };
  }

  /** Revoke one refresh token. */
  revoke(token: string): void {
    const record = this.records.get(hashToken(token));
    if (record !== undefined) {
      record.revoked = true;
    }
  }

  /** Revoke every token in a family. */
  revokeFamily(familyId: string): void {
    for (const record of this.records.values()) {
      if (record.familyId === familyId) {
        record.revoked = true;
      }
    }
  }

  /** Revoke every token for a user. Logout all sessions. */
  revokeAllForUser(userId: string): void {
    for (const record of this.records.values()) {
      if (record.userId === userId) {
        record.revoked = true;
      }
    }
  }

  /** Count active tokens for a user. Used by tests. */
  activeForUser(userId: string): number {
    let count = 0;
    const now = Date.now();
    for (const record of this.records.values()) {
      if (record.userId === userId && !record.revoked && now < record.expiresAt) {
        count += 1;
      }
    }
    return count;
  }
}
