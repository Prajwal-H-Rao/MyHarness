// Server-side register. apps/auth-server tokens returned to Next server, not browser.
const authServerUrl = process.env.AUTH_SERVER_URL ?? "http://localhost:4000";

export async function POST(req: Request): Promise<Response> {
  try {
    const body = (await req.json()) as { email?: string; password?: string; name?: string };
    const res = await fetch(`${authServerUrl}/auth/register`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        email: body.email ?? "",
        password: body.password ?? "",
        name: body.name ?? "",
      }),
    });
    // Do not forward accessToken/refreshToken to the browser.
    return new Response(JSON.stringify({ ok: res.ok }), {
      status: res.ok ? 200 : res.status,
      headers: { "content-type": "application/json" },
    });
  } catch {
    return new Response(JSON.stringify({ ok: false }), {
      status: 500,
      headers: { "content-type": "application/json" },
    });
  }
}
