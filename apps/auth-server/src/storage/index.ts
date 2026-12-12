// Storage factory. PostgreSQL when DATABASE_URL is set. In-memory otherwise.

import { Pool } from "pg";
import { MemoryStorage } from "./memory-rbac.js";
import { PostgresStorage } from "./postgres-rbac.js";
import { migrate } from "./migrate.js";
import type { Storage } from "./types.js";

/** Settings for storage creation. */
export interface StorageSettings {
  /** PostgreSQL connection string. Empty means in-memory. */
  databaseUrl?: string;
  /** Migration directory. Default `migrations` relative to cwd. */
  migrationsDir?: string;
}

/** Created storage plus an optional pool to close. */
export interface StorageHandle {
  storage: Storage;
  pool?: Pool;
  /** True when backed by PostgreSQL. */
  postgres: boolean;
}

/** Create storage. Runs migrations for PostgreSQL. */
export async function createStorage(settings: StorageSettings = {}): Promise<StorageHandle> {
  const databaseUrl = settings.databaseUrl ?? process.env.DATABASE_URL ?? "";
  if (databaseUrl === "") {
    console.warn("auth-server: DATABASE_URL not set. Using in-memory storage. Data is lost on exit.");
    return { storage: new MemoryStorage(), postgres: false };
  }
  const pool = new Pool({ connectionString: databaseUrl });
  try {
    // Fail fast on a bad connection.
    await pool.query("SELECT 1");
    await migrate(pool, settings.migrationsDir ?? process.env.AUTH_MIGRATIONS_DIR ?? "migrations");
  } catch (error) {
    await pool.end().catch(() => undefined);
    throw error;
  }
  return { storage: new PostgresStorage(pool), pool, postgres: true };
}

export { migrate };
