// Express helpers. CORS, JSON errors, Bearer, method guards.

import type { NextFunction, Request, RequestHandler, Response } from "express";
import { AuthError, invalidToken } from "./errors.js";
import { authError } from "./email.js";
import { StorageError } from "./storage/types.js";

/** Extract a Bearer token. Throws invalid_token when absent or malformed. */
export function extractBearerToken(req: Request): string {
  const header = req.headers.authorization;
  if (typeof header !== "string" || header.length === 0) {
    throw invalidToken("Missing Authorization header");
  }
  const match = /^Bearer\s+(.+)$/i.exec(header.trim());
  if (match === null) {
    throw invalidToken("Authorization header must use Bearer scheme");
  }
  return match[1].trim();
}

/** Try to read a Bearer token. Returns undefined when absent. */
export function optionalBearerToken(req: Request): string | undefined {
  try {
    return extractBearerToken(req);
  } catch {
    return undefined;
  }
}

/** Set CORS headers. Answer preflight. */
export function cors(origin: string): RequestHandler {
  return (req, res, next) => {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization, X-OAuth-Secret");
    res.setHeader("Vary", "Origin");
    if (req.method === "OPTIONS") {
      res.status(204).end();
      return;
    }
    next();
  };
}

/** Send a JSON error body. */
export function sendError(res: Response, status: number, code: string, message: string): void {
  res.status(status).json({ error: { code, message } });
}

/** Map unknown errors to a JSON response. Never leak internals. */
export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction): void {
  if (err instanceof AuthError) {
    sendError(res, err.status, err.code, err.message);
    return;
  }
  if (err instanceof StorageError) {
    const mapped = authError(err.kind, err.message);
    sendError(res, mapped.status, mapped.code, mapped.message);
    return;
  }
  // express.json errors.
  const bodyError = err as { type?: string; status?: number };
  if (bodyError.type === "entity.parse.failed") {
    sendError(res, 400, "invalid_input", "Request body must be valid JSON");
    return;
  }
  if (bodyError.type === "entity.too.large") {
    sendError(res, 413, "payload_too_large", "Request body is too large");
    return;
  }
  console.error("auth-server: internal error", err);
  sendError(res, 500, "internal_error", "Internal server error");
}

/** Track known paths to answer JSON 404 and 405. */
export class KnownRoutes {
  private readonly methods = new Map<string, string[]>();

  /** Record an allowed method for a path. */
  add(path: string, method: string): void {
    const list = this.methods.get(path) ?? [];
    if (!list.includes(method)) {
      list.push(method);
    }
    this.methods.set(path, list);
  }

  /** Final middleware. JSON 405 for known paths, JSON 404 otherwise. */
  handler(): RequestHandler {
    return (req, res) => {
      const allowed = this.allowedFor(req.path);
      if (allowed !== undefined) {
        const allow = allowed.includes("GET") ? [...allowed, "HEAD"] : allowed;
        res.setHeader("Allow", allow.join(", "));
        sendError(res, 405, "method_not_allowed", "method not allowed");
        return;
      }
      sendError(res, 404, "not_found", "not found");
    };
  }

  /** Methods for a concrete path. Matches `/x/:id` templates. */
  private allowedFor(path: string): string[] | undefined {
    const exact = this.methods.get(path);
    if (exact !== undefined) {
      return exact;
    }
    const actual = path.split("/");
    for (const [template, methods] of this.methods) {
      const segments = template.split("/");
      if (segments.length !== actual.length) {
        continue;
      }
      const matches = segments.every((seg, i) => (seg.startsWith(":") ? actual[i] !== "" : seg === actual[i]));
      if (matches) {
        return methods;
      }
    }
    return undefined;
  }
}
