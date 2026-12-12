// Server-side proxy for admin access APIs.
// The browser calls this same-origin route. No bearer token reaches the browser.
// apps/auth-server enforces auth:admin.

import { getToken } from "next-auth/jwt";
import { auth } from "@/auth";

const authServerUrl = process.env.AUTH_SERVER_URL ?? "http://localhost:4000";

interface Context {
  params: Promise<{ path: string[] }>;
}

async function proxy(req: Request, ctx: Context): Promise<Response> {
  // Require a next-auth session first.
  const session = await auth();
  if (!session) {
    return json({ error: { code: "unauthorized", message: "sign in required" } }, 401);
  }

  const secureCookie =
    req.headers.get("x-forwarded-proto") === "https" ||
    (process.env.AUTH_URL ?? "").startsWith("https://");
  const token = await getToken({ req, secret: process.env.AUTH_SECRET, secureCookie });
  const accessToken = (token as { accessToken?: string } | null)?.accessToken;
  if (!accessToken) {
    return json({ error: { code: "unauthorized", message: "no access token" } }, 401);
  }

  const { path } = await ctx.params;
  const body = req.method === "GET" ? undefined : await req.text();

  let upstream: Response;
  try {
    upstream = await fetch(`${authServerUrl}/admin/${path.map(encodeURIComponent).join("/")}`, {
      method: req.method,
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${accessToken}`,
      },
      body: body === "" ? undefined : body,
      cache: "no-store",
    });
  } catch {
    return json({ error: { code: "auth_server_unavailable", message: "auth server unavailable" } }, 503);
  }

  const text = await upstream.text();
  return new Response(text, {
    status: upstream.status,
    headers: { "content-type": upstream.headers.get("content-type") ?? "application/json" },
  });
}

function json(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}

export {
  proxy as GET,
  proxy as POST,
  proxy as PUT,
};
