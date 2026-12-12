// Server-side workspace access check.
// Harness session is required. `workspace:read` is checked by apps/auth-server.
// The browser never sees the auth-server bearer token.

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getToken } from "next-auth/jwt";
import { auth } from "@/auth";

const authServerUrl = process.env.AUTH_SERVER_URL ?? "http://localhost:4000";

export type WorkspaceAccess = "granted" | "denied";

/** True when next-auth uses the `__Secure-` cookie prefix (HTTPS). */
export async function useSecureCookie(): Promise<boolean> {
  const h = await headers();
  if ((h.get("x-forwarded-proto") ?? "") === "https") {
    return true;
  }
  return (process.env.AUTH_URL ?? process.env.NEXTAUTH_URL ?? "").startsWith("https://");
}

/** Read the access token from the HttpOnly next-auth cookie. */
export async function readAccessToken(): Promise<string | undefined> {
  const token = await getToken({
    req: { headers: await headers() },
    secret: process.env.AUTH_SECRET,
    secureCookie: await useSecureCookie(),
  });
  return (token as { accessToken?: string } | null)?.accessToken;
}

/** Ask apps/auth-server for a permission. Returns "granted" or "denied". */
export async function checkPermission(permission: string): Promise<WorkspaceAccess> {
  const accessToken = await readAccessToken();
  if (!accessToken) {
    return "denied";
  }
  try {
    const res = await fetch(`${authServerUrl}/auth/authorize`, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${accessToken}` },
      body: JSON.stringify({ permission }),
      cache: "no-store",
    });
    return res.ok ? "granted" : "denied";
  } catch {
    return "denied";
  }
}

/** Require a session. Redirect to login when absent. */
export async function requireSession(): Promise<void> {
  const session = await auth();
  if (!session) {
    redirect("/login");
  }
}
