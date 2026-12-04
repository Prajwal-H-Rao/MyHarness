"use client";

import { useState } from "react";
import { GoogleWorkspaceConnection } from "./GoogleWorkspaceConnection";
import type {
  GoogleWorkspaceAccess,
  GoogleWorkspaceResource,
} from "./types/google-workspace";

export function GoogleWorkspacePanel() {
  const [access, setAccess] = useState<GoogleWorkspaceAccess>({
    docs: false,
    sheets: false,
  });

  function updateAccess(resource: GoogleWorkspaceResource, enabled: boolean) {
    setAccess((current) => ({ ...current, [resource]: enabled }));
  }

  return (
    <section
      aria-labelledby="google-workspace-title"
      className="google-workspace"
    >
      <header className="google-workspace-header">
        <div>
          <h1 id="google-workspace-title">Google Workspace</h1>
          <p>Configure future agent access to Docs and Sheets</p>
        </div>
      </header>
      <div className="google-workspace-body">
        <GoogleWorkspaceConnection
          access={access}
          onAccessChange={updateAccess}
        />
      </div>
    </section>
  );
}
