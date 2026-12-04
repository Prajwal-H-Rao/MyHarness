"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { Button, Input } from "@prajwalrao/me-wi";
import DarkModeOutlinedIcon from "@mui/icons-material/DarkModeOutlined";
import LightModeOutlinedIcon from "@mui/icons-material/LightModeOutlined";
import { HarnessBrand } from "@/features/brand/HarnessBrand";
import { OAuthButtons } from "./OAuthButtons";
import type {
  AuthMode,
  AuthPageProps,
  AuthTheme,
  OAuthProvider,
} from "./types/auth";

const pageCopy: Record<AuthMode, { title: string; submit: string }> = {
  login: { title: "Sign in to Harness", submit: "Sign in" },
  signup: { title: "Create your account", submit: "Create account" },
};

function providerName(provider: OAuthProvider) {
  return provider === "google" ? "Google" : "GitHub";
}

export function AuthPage({ mode }: AuthPageProps) {
  const isSignup = mode === "signup";
  const [notice, setNotice] = useState("");
  const [theme, setTheme] = useState<AuthTheme>("light");

  function submitCredentials(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotice(
      isSignup
        ? "Account creation is not connected. No account was created."
        : "Sign-in is not connected. No session was started.",
    );
  }

  function showOAuthNotice(provider: OAuthProvider) {
    setNotice(
      `${providerName(provider)} OAuth is not configured. No authorization was attempted.`,
    );
  }

  return (
    <main
      className="auth-page"
      data-theme={theme === "dark" ? "me-wi-dark" : "me-wi-light"}
    >
      <section aria-labelledby="auth-title" className="auth-panel">
        <header className="auth-header">
          <HarnessBrand />
          <div className="auth-header-actions">
            <Link className="auth-back-link" href="/">Back to home</Link>
            <Button
              aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
              className="auth-theme-toggle top-action"
              onClick={() =>
                setTheme((current) => (current === "dark" ? "light" : "dark"))
              }
              size="s"
              type="button"
              variant="ghost"
            >
              {theme === "dark" ? (
                <LightModeOutlinedIcon />
              ) : (
                <DarkModeOutlinedIcon />
              )}
            </Button>
          </div>
        </header>
        <div className="auth-content">
          <h1 id="auth-title">{pageCopy[mode].title}</h1>
          <p className="auth-intro">
            Use email or continue with a provider. Authentication is not
            connected in this preview.
          </p>
          <OAuthButtons onUnavailable={showOAuthNotice} />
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
