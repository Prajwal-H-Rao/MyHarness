// Server-side proxy. Browser calls same-origin /api/agent/chat.
// Bearer access token is NOT in the browser. Read server-side. Forward to apps/llm-server.
import { getToken } from "next-auth/jwt";
import { auth } from "@/auth";

const llmServerUrl = process.env.LLM_SERVER_URL ?? "http://localhost:4100";

export async function POST(req: Request): Promise<Response> {
  // next-auth session. Same-origin + HttpOnly cookie.
  const session = await auth();
  if (!session) {
    return json({ error: "unauthorized" }, 401);
  }

  // Read apps/auth-server access token from the encrypted HttpOnly session cookie.
  const secureCookie =
    req.headers.get("x-forwarded-proto") === "https" ||
    (process.env.AUTH_URL ?? "").startsWith("https://");
  const token = await getToken({
    req,
    secret: process.env.AUTH_SECRET,
    secureCookie,
  });
  const accessToken = (token as { accessToken?: string } | null)?.accessToken;
  if (!accessToken) {
    return json({ error: "no access token" }, 401);
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return json({ error: "invalid json" }, 400);
  }

  // Forward Bearer to apps/llm-server. `agents:run`.
  const upstream = await fetch(`${llmServerUrl}/agent/chat`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify(body ?? {}),
  });

  const text = await upstream.text();
  return new Response(text, {
    status: upstream.status,
    headers: { "content-type": upstream.headers.get("content-type") ?? "application/json" },
  });
}

function json(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}
