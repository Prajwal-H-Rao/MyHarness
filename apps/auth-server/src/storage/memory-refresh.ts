// In-memory refresh-token layer. Rotation with reuse detection.

import { createHash, randomBytes } from "node:crypto";
import { MemoryUserLayer } from "./memory-users.js";
import { StorageError, STORAGE_ERRORS, type RotatedRefresh } from "./types.js";

interface RefreshRecord {
  userId: string;
  familyId: string;
  issuedAt: number;
  expiresAt: number;
  revoked: boolean;
}

/** Hash a raw refresh token. Only hashes are stored. */
export function hashRefreshToken(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

function randomToken(): string {
  return randomBytes(32).toString("hex");
}

/** Adds refresh-token methods to the memory chain. */
export class MemoryRefreshLayer extends MemoryUserLayer {
  protected readonly refreshRecords = new Map<string, RefreshRecord>();

  /** Issue a refresh token. Returns the raw token. */
  async issueRefresh(userId: string, ttlSeconds: number, familyId = ""): Promise<string> {
    const token = randomToken();
    const family = familyId === "" ? randomToken() : familyId;
    const now = Date.now();
    this.refreshRecords.set(hashRefreshToken(token), {
      userId,
      familyId: family,
      issuedAt: now,
      expiresAt: now + ttlSeconds * 1000,
      revoked: false,
    });
    return token;
  }

  /** Verify, revoke, and reissue. Reuse of a revoked token revokes the family. */
  async rotateRefresh(token: string, ttlSeconds: number): Promise<RotatedRefresh> {
    const record = this.refreshRecords.get(hashRefreshToken(token));
    if (record === undefined) {
      throw new StorageError(STORAGE_ERRORS.invalidRefresh);
    }
    if (record.revoked) {
      this.revokeFamily(record.familyId);
      throw new StorageError(STORAGE_ERRORS.invalidRefresh);
    }
    if (Date.now() > record.expiresAt) {
      record.revoked = true;
      throw new StorageError(STORAGE_ERRORS.invalidRefresh);
    }
    record.revoked = true;
    const newToken = randomToken();
    const now = Date.now();
    this.refreshRecords.set(hashRefreshToken(newToken), {
      userId: record.userId,
      familyId: record.familyId,
      issuedAt: now,
      expiresAt: now + ttlSeconds * 1000,
      revoked: false,
    });
    return { userId: record.userId, refreshToken: newToken };
  }

  /** Revoke one refresh token. */
  async revokeRefresh(token: string): Promise<void> {
    const record = this.refreshRecords.get(hashRefreshToken(token));
    if (record !== undefined) {
      record.revoked = true;
    }
  }

  /** Revoke every refresh token for a user. */
  async revokeAllRefresh(userId: string): Promise<void> {
    for (const record of this.refreshRecords.values()) {
      if (record.userId === userId) {
        record.revoked = true;
      }
    }
  }

  /** Count active refresh tokens for a user. Tests. */
  async activeRefreshForUser(userId: string): Promise<number> {
    let count = 0;
    const now = Date.now();
    for (const record of this.refreshRecords.values()) {
      if (record.userId === userId && !record.revoked && now < record.expiresAt) {
        count += 1;
      }
    }
    return count;
  }

  private revokeFamily(familyId: string): void {
    for (const record of this.refreshRecords.values()) {
      if (record.familyId === familyId) {
        record.revoked = true;
      }
    }
  }
}
