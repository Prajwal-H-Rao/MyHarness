// Express auth server. Signing, registration, authorization, refresh, OAuth token exchange.

import express, { type Express, type Request, type RequestHandler, type Response } from "express";
import { resolveConfig, type AuthConfig, type AuthServerOptions } from "./config.js";
import { AuthError } from "./errors.js";
import { authorize } from "./authorization.js";
import { signJwt, verifyJwt } from "./jwt.js";
import { RefreshError } from "./refresh.js";
import { toPublicUser } from "./users.js";
import type { JwtClaims, StoredUser } from "./types.js";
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
  // No body or JSON null means an empty object.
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
  const app = express();
  const known = new KnownRoutes();
  app.disable("x-powered-by");
  app.use(cors(config.corsOrigin));
  app.use(express.json({ limit: "64kb" }));

  const route = (method: "get" | "post", path: string, handler: RequestHandler): void => {
    known.add(path, method.toUpperCase());
    app[method](path, handler);
  };

  const verifyOptions = () => ({ issuer: config.issuer, audience: config.audience });

  const issueToken = (user: StoredUser): string =>
    signJwt(
      {
        sub: user.id,
        email: user.email,
        name: user.name,
        roles: [...user.roles],
      } satisfies JwtClaims,
      config.jwtSecret,
      { expiresInSeconds: config.tokenTtlSeconds, issuer: config.issuer, audience: config.audience },
    );

  const issueTokens = (user: StoredUser): TokenResponse => ({
    user: toPublicUser(user),
    accessToken: issueToken(user),
    refreshToken: config.refreshStore.issue(user.id, config.refreshTtlSeconds),
    tokenType: "Bearer",
    expiresIn: config.tokenTtlSeconds,
  });

  const authenticate = async (req: Request): Promise<StoredUser> => {
    const token = extractBearerToken(req);
    const claims = verifyJwt(token, config.jwtSecret, verifyOptions());
    const user = await config.store.findById(claims.sub);
    if (user === undefined) {
      throw new AuthError("invalid_token", "user no longer exists", 401);
    }
    return user;
  };

  route("get", "/health", (_req, res) => {
    res.json({ status: "ok" });
  });

  route("post", "/auth/register", async (req, res) => {
    const body = bodyObject(req.body);
    // Extra fields, including roles, are ignored.
    const user = await config.store.register({
      email: stringField(body, "email"),
      password: stringField(body, "password"),
      name: stringField(body, "name"),
    });
    const stored = await config.store.findById(user.id);
    if (stored === undefined) {
      throw new AuthError("user_not_found", "user not found", 404);
    }
    res.status(201).json(issueTokens(stored));
  });

  route("post", "/auth/login", async (req, res) => {
    const body = bodyObject(req.body);
    const user = await config.store.verifyCredentials(
      stringField(body, "email"),
      stringField(body, "password"),
    );
    res.json(issueTokens(user));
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
    // Reject a validly signed token for a missing user.
    if ((await config.store.findById(claims.sub)) === undefined) {
      throw new AuthError("invalid_token", "user no longer exists", 401);
    }
    res.json({ valid: true, claims });
  });

  route("post", "/auth/authorize", async (req, res) => {
    const user = await authenticate(req);
    const body = bodyObject(req.body);
    authorize(user.roles, {
      role: stringField(body, "role"),
      permission: stringField(body, "permission"),
    });
    res.json({ authorized: true, user: toPublicUser(user) });
  });

  route("post", "/auth/refresh", async (req, res) => {
    const body = bodyObject(req.body);
    const token = stringField(body, "refreshToken");
    if (token === "") {
      throw new AuthError("invalid_input", "refreshToken is required", 400);
    }
    let rotated: { userId: string; refreshToken: string };
    try {
      rotated = config.refreshStore.rotate(token, config.refreshTtlSeconds);
    } catch (error) {
      if (error instanceof RefreshError) {
        throw new AuthError("invalid_refresh_token", "invalid refresh token", 401);
      }
      throw error;
    }
    const user = await config.store.findById(rotated.userId);
    if (user === undefined) {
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
    const body = bodyObject(req.body ?? {});
    const token = stringField(body, "refreshToken");
    if (token !== "") {
      config.refreshStore.revoke(token);
    }
    const bearer = optionalBearerToken(req);
    if (bearer !== undefined && boolField(body, "all")) {
      try {
        const claims = verifyJwt(bearer, config.jwtSecret, verifyOptions());
        config.refreshStore.revokeAllForUser(claims.sub);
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
    const user = await config.store.oauthLogin(profile);
    res.json(issueTokens(user));
  });

  app.use(known.handler());
  app.use(errorHandler);
  return app;
}

/** Constant-time string compare. Length leak is acceptable for a shared secret. */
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

/** Attach the resolved config. Used by main. */
export function configFor(options: AuthServerOptions = {}): AuthConfig {
  return resolveConfig(options);
}

export type { Response };
