// Express helpers for the LLM server. CORS, JSON errors, 404/405.

import type { NextFunction, Request, RequestHandler, Response } from "express";

/** A 400 error. */
export class BadRequest extends Error {}

/** A connector error. Maps to 400 connector_error. */
export class ConnectorError extends Error {}

/** Set CORS headers. Answer preflight. */
export function cors(origin: string): RequestHandler {
  return (req, res, next) => {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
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

/** Safe provider error messages. Never include a key or URL. */
const SAFE_PROVIDER_MESSAGE = /^(provider status \d+|provider request failed|invalid provider request|decode (chat|embeddings) response)$/;

/** Map errors to JSON. Bad input 400. Connector 400. Other async work 502. */
export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction): void {
  if (err instanceof BadRequest) {
    sendError(res, 400, "invalid_input", err.message);
    return;
  }
  if (err instanceof ConnectorError) {
    sendError(res, 400, "connector_error", err.message);
    return;
  }
  const parseError = err as { type?: string };
  if (parseError.type === "entity.parse.failed") {
    sendError(res, 400, "invalid_input", "request body must be valid JSON");
    return;
  }
  if (parseError.type === "entity.too.large") {
    sendError(res, 413, "payload_too_large", "request body is too large");
    return;
  }
  const message = err instanceof Error ? err.message : "";
  if (SAFE_PROVIDER_MESSAGE.test(message)) {
    sendError(res, 502, "provider_error", message);
    return;
  }
  console.error("llm-server: internal error", err);
  sendError(res, 500, "internal_error", "internal server error");
}

/** Track known paths for JSON 404/405. */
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
      const allowed = this.methods.get(req.path);
      if (allowed !== undefined) {
        const allow = allowed.includes("GET") ? [...allowed, "HEAD"] : allowed;
        res.setHeader("Allow", allow.join(", "));
        sendError(res, 405, "method_not_allowed", "method not allowed");
        return;
      }
      sendError(res, 404, "not_found", "not found");
    };
  }
}
