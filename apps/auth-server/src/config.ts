// Environment loading and resolved settings.

import { readFileSync } from "node:fs";
import { UserStore } from "./users.js";
import { RefreshStore } from "./refresh.js";

/** Development JWT secret. Rejected in production. */
export const DEV_JWT_SECRET = "dev-only-insecure-secret-change-me";

/** Default values. */
export const DEFAULT_TOKEN_TTL_SECONDS = 3600;
export const DEFAULT_REFRESH_TTL_SECONDS = 86400;

/** Resolved runtime settings. */
export interface AuthConfig {
  store: UserStore;
  jwtSecret: string;
  tokenTtlSeconds: number;
  refreshTtlSeconds: number;
  issuer?: string;
  audience?: string;
  oauthSecret: string;
  corsOrigin: string;
  refreshStore: RefreshStore;
  nodeEnv: string;
}

/** Options for `createAuthServer`. */
export interface AuthServerOptions {
  store?: UserStore;
  jwtSecret?: string;
  tokenTtlSeconds?: number;
  refreshTtlSeconds?: number;
  issuer?: string;
  audience?: string;
  oauthSecret?: string;
  corsOrigin?: string;
  refreshStore?: RefreshStore;
  nodeEnv?: string;
}

/** Read KEY=VALUE lines into env. Does not override set vars. */
export function loadDotEnv(path: string): void {
  let data: string;
  try {
    data = readFileSync(path, "utf8");
  } catch {
    return;
  }
  for (const line of data.split("\n")) {
    const trimmed = line.trim();
    if (trimmed === "" || trimmed.startsWith("#")) {
      continue;
    }
    const eq = trimmed.indexOf("=");
    if (eq === -1) {
      continue;
    }
    const key = trimmed.slice(0, eq).trim();
    const value = trimmed.slice(eq + 1).trim().replace(/^["']|["']$/g, "");
    if (key !== "" && process.env[key] === undefined) {
      process.env[key] = value;
    }
  }
}

function positiveInt(raw: string | undefined, fallback: number): number {
  const value = Number(raw);
  return Number.isFinite(value) && value > 0 ? Math.floor(value) : fallback;
}

/** Resolve settings from options and environment. Throws on an insecure production setup. */
export function resolveConfig(options: AuthServerOptions = {}): AuthConfig {
  const nodeEnv = options.nodeEnv ?? process.env.NODE_ENV ?? "development";
  const jwtSecret = options.jwtSecret ?? process.env.AUTH_JWT_SECRET ?? DEV_JWT_SECRET;

  if (jwtSecret === DEV_JWT_SECRET) {
    if (nodeEnv === "production") {
      throw new Error("AUTH_JWT_SECRET must be set in production");
    }
    console.warn("auth-server: using development JWT secret. Set AUTH_JWT_SECRET in production.");
  }
  if (nodeEnv === "production" && jwtSecret.trim() === "") {
    throw new Error("AUTH_JWT_SECRET must be a non-empty value in production");
  }

  return {
    store: options.store ?? new UserStore(),
    jwtSecret,
    tokenTtlSeconds: options.tokenTtlSeconds ?? positiveInt(process.env.AUTH_TOKEN_TTL_SECONDS, DEFAULT_TOKEN_TTL_SECONDS),
    refreshTtlSeconds: options.refreshTtlSeconds ?? positiveInt(process.env.AUTH_REFRESH_TOKEN_TTL_SECONDS, DEFAULT_REFRESH_TTL_SECONDS),
    issuer: options.issuer ?? process.env.AUTH_JWT_ISSUER,
    audience: options.audience ?? process.env.AUTH_JWT_AUDIENCE,
    oauthSecret: options.oauthSecret ?? process.env.AUTH_OAUTH_SECRET ?? "",
    corsOrigin: options.corsOrigin ?? process.env.AUTH_CORS_ORIGIN ?? "http://localhost:3000",
    refreshStore: options.refreshStore ?? new RefreshStore(),
    nodeEnv,
  };
}
