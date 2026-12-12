// Auth client. Every LLM and context call is checked by the auth server.
// This service never trusts a client-supplied identity.

import type { NextFunction, Request, RequestHandler, Response } from "express";

/** Default auth server URL. */
export const DEFAULT_AUTH_SERVER_URL = "http://localhost:4000";

/** Default required permission. */
export const DEFAULT_PERMISSION = "llm:call";

/** Outcome of an auth check. */
type AuthOutcome = "ok" | "unauthorized" | "forbidden" | "unavailable";

/** Calls the auth server and guards Express routes. */
export class AuthClient {
  readonly baseUrl: string;
  readonly permission: string;
  /** Request timeout in milliseconds. */
  readonly timeoutMs: number;

  constructor(baseUrl = DEFAULT_AUTH_SERVER_URL, permission = DEFAULT_PERMISSION, timeoutMs = 5000) {
    this.baseUrl = baseUrl.replace(/\/+$/, "");
    this.permission = permission === "" ? DEFAULT_PERMISSION : permission;
    this.timeoutMs = timeoutMs;
  }

  /** Ask the auth server to authorize a token for this permission. */
  async authorize(token: string): Promise<AuthOutcome> {
    let response: Response | globalThis.Response;
    try {
      response = await fetch(`${this.baseUrl}/auth/authorize`, {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
        body: JSON.stringify({ permission: this.permission }),
        signal: AbortSignal.timeout(this.timeoutMs),
      });
    } catch {
      // Network error or malformed URL. Do not echo details.
      return "unavailable";
    }
    switch (response.status) {
      case 200:
        return "ok";
      case 401:
        return "unauthorized";
      case 403:
        return "forbidden";
      default:
        return "unavailable";
    }
  }

  /** Express middleware. Rejects before the handler runs. */
  middleware(): RequestHandler {
    return (req: Request, res: Response, next: NextFunction) => {
      const header = req.headers.authorization;
      const match = typeof header === "string" ? /^Bearer\s+(.+)$/i.exec(header.trim()) : null;
      if (match === null) {
        sendAuthError(res, 401, "unauthorized", "missing Authorization header");
        return;
      }
      this.authorize(match[1].trim())
        .then((outcome) => {
          if (outcome === "ok") {
            next();
            return;
          }
          if (outcome === "unauthorized") {
            sendAuthError(res, 401, "unauthorized", "invalid token");
            return;
          }
          if (outcome === "forbidden") {
            sendAuthError(res, 403, "forbidden", "forbidden");
            return;
          }
          sendAuthError(res, 503, "auth_server_unavailable", "auth server unavailable");
        })
        .catch(() => sendAuthError(res, 503, "auth_server_unavailable", "auth server unavailable"));
    };
  }
}

function sendAuthError(res: Response, status: number, code: string, message: string): void {
  res.status(status).json({ error: { code, message } });
}
