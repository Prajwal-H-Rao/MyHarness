// Express auth server. Signing, registration, authorization, refresh, OAuth token exchange.

import express, { type Express, type Request, type RequestHandler } from "express";
import { resolveConfig, type AuthServerOptions } from "./config.js";
import { AuthError } from "./errors.js";
import { hasRole, PERMISSIONS } from "./authorization.js";
import { signJwt, verifyJwt } from "./jwt.js";
import { toPublicUser, type Storage, type UserRecord } from "./storage/types.js";
import { registerAdminRoutes } from "./admin.js";
import {
  KnownRoutes,
  cors,
  errorHandler,
  extractBearerToken,
  optionalBearerToken,
  sendError,
} from "./middleware.js";

/** Response body for token endpoints. */
export interface TokenResponse {
  user: ReturnType<typeof toPublicUser>;
  accessToken: string;
  refreshToken: string;
  tokenType: string;
  expiresIn: number;
}

function bodyObject(body: unknown): Record<string, unknown> {
  if (body === undefined || body === null) {
    return {};
  }
  if (typeof body !== "object" || Array.isArray(body)) {
    throw new AuthError("invalid_input", "Request body must be a JSON object", 400);
  }
  return body as Record<string, unknown>;
}

function stringField(body: Record<string, unknown>, key: string): string {
  return typeof body[key] === "string" ? (body[key] as string) : "";
}

function boolField(body: Record<string, unknown>, key: string): boolean {
  const value = body[key];
  return value === true || value === "true";
}

/** Build the auth Express app. */
export function createAuthServer(options: AuthServerOptions = {}): Express {
  const config = resolveConfig(options);
  const storage: Storage = config.storage;
  const app = express();
  const known = new KnownRoutes();
  app.disable("x-powered-by");
  app.use(cors(config.corsOrigin));
  app.use(express.json({ limit: "64kb" }));

  const route = (method: "get" | "post" | "put", path: string, handler: RequestHandler): void => {
    known.add(path, method.toUpperCase());
    app[method](path, handler);
  };

  const verifyOptions = () => ({ issuer: config.issuer, audience: config.audience });

  const issueToken = (user: UserRecord): string =>
    signJwt(
      { sub: user.id, email: user.email, name: user.name, roles: [...user.roles] },
      config.jwtSecret,
      { expiresInSeconds: config.tokenTtlSeconds, issuer: config.issuer, audience: config.audience },
    );

  const issueTokens = async (user: UserRecord): Promise<TokenResponse> => ({
    user: toPublicUser(user),
    accessToken: issueToken(user),
    refreshToken: await storage.issueRefresh(user.id, config.refreshTtlSeconds),
    tokenType: "Bearer",
    expiresIn: config.tokenTtlSeconds,
  });

  const authenticate = async (req: Request): Promise<UserRecord> => {
    const claims = verifyJwt(extractBearerToken(req), config.jwtSecret, verifyOptions());
    const user = await storage.findById(claims.sub);
    // Disabled and missing accounts cannot authenticate.
    if (user === undefined || user.disabledAt !== undefined) {
      throw new AuthError("invalid_token", "user is unavailable", 401);
    }
    return user;
  };

  route("get", "/health", (_req, res) => {
    res.json({ status: "ok" });
  });

  route("post", "/auth/register", async (req, res) => {
    const body = bodyObject(req.body);
    const user = await storage.register({
      email: stringField(body, "email"),
      password: stringField(body, "password"),
      name: stringField(body, "name"),
    });
    res.status(201).json(await issueTokens(user));
  });

  route("post", "/auth/login", async (req, res) => {
    const body = bodyObject(req.body);
    const user = await storage.verifyCredentials(
      stringField(body, "email"),
      stringField(body, "password"),
    );
    res.json(await issueTokens(user));
  });

  route("get", "/auth/me", async (req, res) => {
    const user = await authenticate(req);
    res.json({ user: toPublicUser(user) });
  });

  route("post", "/auth/verify", async (req, res) => {
    const body = bodyObject(req.body);
    let token = stringField(body, "token");
    if (token === "") {
      token = extractBearerToken(req);
    }
    const claims = verifyJwt(token, config.jwtSecret, verifyOptions());
    const user = await storage.findById(claims.sub);
    if (user === undefined || user.disabledAt !== undefined) {
      throw new AuthError("invalid_token", "user is unavailable", 401);
    }
    res.json({ valid: true, claims });
  });

  route("post", "/auth/authorize", async (req, res) => {
    const user = await authenticate(req);
    const body = bodyObject(req.body);
    const role = stringField(body, "role");
    const permission = stringField(body, "permission");
    // Check current roles and grants from storage. Not stale JWT claims.
    if (role !== "" && !hasRole(user.roles, role)) {
      throw new AuthError("forbidden", `role required: ${role}`, 403);
    }
    if (permission !== "" && !(await storage.hasPermission(user.roles, permission))) {
      throw new AuthError("forbidden", `permission required: ${permission}`, 403);
    }
    res.json({ authorized: true, user: toPublicUser(user) });
  });

  route("post", "/auth/refresh", async (req, res) => {
    const body = bodyObject(req.body);
    const token = stringField(body, "refreshToken");
    if (token === "") {
      throw new AuthError("invalid_input", "refreshToken is required", 400);
    }
    const rotated = await storage.rotateRefresh(token, config.refreshTtlSeconds);
    const user = await storage.findById(rotated.userId);
    if (user === undefined || user.disabledAt !== undefined) {
      throw new AuthError("invalid_refresh_token", "invalid refresh token", 401);
    }
    res.json({
      user: toPublicUser(user),
      accessToken: issueToken(user),
      refreshToken: rotated.refreshToken,
      tokenType: "Bearer",
      expiresIn: config.tokenTtlSeconds,
    });
  });

  route("post", "/auth/logout", async (req, res) => {
    const body = bodyObject(req.body);
    const token = stringField(body, "refreshToken");
    if (token !== "") {
      await storage.revokeRefresh(token);
    }
    const bearer = optionalBearerToken(req);
    if (bearer !== undefined && boolField(body, "all")) {
      try {
        const claims = verifyJwt(bearer, config.jwtSecret, verifyOptions());
        await storage.revokeAllRefresh(claims.sub);
      } catch {
        // Invalid access token. Still revoke the refresh token above.
      }
    }
    res.json({ ok: true });
  });

  route("post", "/auth/oauth", async (req, res) => {
    // Shared secret. Only the next-auth server should call this.
    if (config.oauthSecret === "") {
      throw new AuthError("unauthorized", "oauth secret not configured", 401);
    }
    const provided = req.headers["x-oauth-secret"];
    if (typeof provided !== "string" || !constantTimeEqual(provided, config.oauthSecret)) {
      throw new AuthError("unauthorized", "invalid oauth secret", 401);
    }
    const body = bodyObject(req.body);
    const profile = {
      provider: stringField(body, "provider"),
      providerUserId: stringField(body, "providerUserId") || stringField(body, "providerAccountId"),
      email: stringField(body, "email"),
      name: stringField(body, "name"),
      emailVerified: boolField(body, "emailVerified"),
    };
    if (profile.provider === "" || profile.providerUserId === "") {
      throw new AuthError("invalid_input", "provider and providerUserId are required", 400);
    }
    const user = await storage.oauthLogin(profile);
    // A disabled account cannot authenticate, even through OAuth.
    if (user.disabledAt !== undefined) {
      throw new AuthError("invalid_token", "user is unavailable", 401);
    }
    res.json(await issueTokens(user));
  });

  // Admin access management. Requires auth:admin.
  registerAdminRoutes(route, storage, authenticate);

  app.use(known.handler());
  app.use(errorHandler);
  return app;
}

/** Constant-time string compare. */
export function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) {
    return false;
  }
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

/** Permission used by admin routes. */
export const ADMIN_PERMISSION = PERMISSIONS.authAdmin;
