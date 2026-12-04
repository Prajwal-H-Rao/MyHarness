"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Button } from "@prajwalrao/me-wi";
import { HarnessBrand } from "@/features/brand/HarnessBrand";
import { WorkspaceShell } from "@/features/workspace/WorkspaceShell";

const accessKey = "harness-mock-workspace-access";

export function MockWorkspaceGate() {
  const [checked, setChecked] = useState(false);
  const [accessGranted, setAccessGranted] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    try {
      setAccessGranted(sessionStorage.getItem(accessKey) === "granted");
    } catch {
      setError("This browser could not check temporary preview access.");
    } finally {
      setChecked(true);
    }
  }, []);

  function enterPreview() {
    try {
      sessionStorage.setItem(accessKey, "granted");
      setAccessGranted(true);
      setError("");
    } catch {
      setError("Temporary preview access could not be saved in this tab.");
    }
  }

  if (!checked) {
    return (
      <main aria-busy="true" className="mock-access-page">
        <p role="status">Checking preview access…</p>
      </main>
    );
  }

  if (accessGranted) return <WorkspaceShell />;

  return (
    <main className="mock-access-page">
      <section aria-labelledby="mock-access-title" className="mock-access-panel">
        <HarnessBrand />
        <h1 id="mock-access-title">Workspace preview</h1>
        <p>
          This temporary gate only hides the UI in this browser tab. It is not
          authentication and does not protect real data.
        </p>
        <Button
          className="mock-access-button"
          color="var(--accent)"
          foreground="var(--accent-ink)"
          onClick={enterPreview}
          size="m"
          type="button"
          variant="solid"
        >
          Enter mock workspace
        </Button>
        {error && <p className="mock-access-error" role="alert">{error}</p>}
        <Link href="/">Back to landing page</Link>
      </section>
    </main>
  );
}
