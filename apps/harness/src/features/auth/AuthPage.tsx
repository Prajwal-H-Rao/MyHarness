"use client";

import { useState, type FormEvent } from "react";
import { signIn } from "next-auth/react";
import Link from "next/link";
import { Button, Input } from "@prajwalrao/me-wi";
import { HarnessBrand } from "@/features/brand/HarnessBrand";
import { OAuthButtons } from "./OAuthButtons";
import type { AuthMode, AuthPageProps } from "./types/auth";

const pageCopy: Record<AuthMode, { title: string; submit: string }> = {
  login: { title: "Sign in to Harness", submit: "Sign in" },
  signup: { title: "Create your account", submit: "Create account" },
};

export function AuthPage({ mode }: AuthPageProps) {
  const isSignup = mode === "signup";
  const [notice, setNotice] = useState("");

  async function submitCredentials(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email") ?? "");
    const password = String(form.get("password") ?? "");
    const name = String(form.get("name") ?? "");
    try {
      // Normal signup. Register in apps/auth-server.
      if (isSignup) {
        // Server-side register. Tokens not forwarded to browser.
        const reg = await fetch("/api/auth/register", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ email, password, name }),
        });
        if (!reg.ok) {
          setNotice("Account creation failed.");
          return;
        }
      }
      // Normal login via next-auth Credentials. Server-side.
      // apps/auth-server issues JWT access + refresh. Then same jwt logic as OAuth.
      const result = await signIn("credentials", { email, password, redirect: false });
      if (result?.ok || !result?.error) {
        setNotice(isSignup ? "Account created. Signed in." : "Signed in.");
        return;
      }
      setNotice(isSignup ? "Account created. Sign-in failed." : "Sign-in failed.");
    } catch {
      setNotice(isSignup ? "Account creation failed." : "Sign-in failed.");
    }
  }

  return (
    <main className="auth-page" data-theme="me-wi-light">
      <section aria-labelledby="auth-title" className="auth-panel">
        <header className="auth-header">
          <HarnessBrand />
          <Link className="auth-back-link" href="/">Back to home</Link>
        </header>
        <div className="auth-content">
          <h1 id="auth-title">{pageCopy[mode].title}</h1>
          <p className="auth-intro">
            Use email or continue with a provider. Provider OAuth uses
            next-auth. Backend issues JWT access + refresh.
          </p>
          <OAuthButtons />
          <div aria-hidden="true" className="auth-divider">
            <span>or use email</span>
          </div>
          <form className="auth-form" onSubmit={submitCredentials}>
            {isSignup && (
              <div className="auth-field">
                <label htmlFor="auth-name">Name</label>
                <Input
                  autoComplete="name"
                  className="auth-input"
                  id="auth-name"
                  name="name"
                  required
                  size="m"
                />
              </div>
            )}
            <div className="auth-field">
              <label htmlFor="auth-email">Email</label>
              <Input
                autoComplete="email"
                className="auth-input"
                id="auth-email"
                name="email"
                required
                size="m"
                type="email"
              />
            </div>
            <div className="auth-field">
              <label htmlFor="auth-password">Password</label>
              <Input
                autoComplete={isSignup ? "new-password" : "current-password"}
                className="auth-input"
                id="auth-password"
                minLength={8}
                name="password"
                required
                size="m"
                type="password"
              />
            </div>
            <Button
              className="auth-submit"
              color="var(--accent)"
              foreground="var(--accent-ink)"
              size="m"
              type="submit"
              variant="solid"
            >
              {pageCopy[mode].submit}
            </Button>
          </form>
          {notice && <p aria-live="polite" className="auth-notice" role="status">{notice}</p>}
          <p className="auth-switch">
            {isSignup ? "Already have an account?" : "New to Harness?"}{" "}
            <Link href={isSignup ? "/login" : "/signup"}>
              {isSignup ? "Sign in" : "Create an account"}
            </Link>
          </p>
          <Link className="auth-workspace-link" href="/workspace">
            Open the workspace preview
          </Link>
        </div>
      </section>
    </main>
  );
}
