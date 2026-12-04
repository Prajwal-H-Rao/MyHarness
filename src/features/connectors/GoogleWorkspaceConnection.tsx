"use client";

import { Badge, Button, Toggle } from "@prajwalrao/me-wi";
import type { GoogleWorkspaceConnectionProps } from "./types/google-workspace";

const apiReferences = [
  {
    name: "Google Drive Picker",
    detail: "Let the user choose a specific Drive file.",
    url: "https://developers.google.com/workspace/drive/picker/guides/overview",
  },
  {
    name: "Google Docs API",
    detail: "Agents can update document structure with documents.batchUpdate.",
    url: "https://developers.google.com/workspace/docs/api/how-tos/overview",
  },
  {
    name: "Google Sheets API",
    detail: "Agents can update cell ranges with spreadsheets.values.batchUpdate.",
    url: "https://developers.google.com/workspace/sheets/api/guides/concepts",
  },
];

export function GoogleWorkspaceConnection({
  access,
  onAccessChange,
}: GoogleWorkspaceConnectionProps) {
  return (
    <section aria-labelledby="google-connector-title" className="google-connector">
      <div className="google-connector-heading">
        <div>
          <h2 id="google-connector-title">Google Workspace connector</h2>
          <p>Agent edits will use Google APIs after a runtime is connected.</p>
        </div>
        <Badge color="warning" size="s" variant="soft">Not connected</Badge>
      </div>
      <div
        aria-label="Agent edit permissions"
        className="google-agent-access"
        role="group"
      >
        <div className="google-agent-access-row">
          <div>
            <strong>Google Docs</strong>
            <span>Allow agents to edit selected documents</span>
          </div>
          <Toggle
            aria-label="Allow agents to edit Google Docs"
            checked={access.docs}
            onChange={(event) => onAccessChange("docs", event.target.checked)}
            size="s"
          />
        </div>
        <div className="google-agent-access-row">
          <div>
            <strong>Google Sheets</strong>
            <span>Allow agents to edit selected spreadsheets</span>
          </div>
          <Toggle
            aria-label="Allow agents to edit Google Sheets"
            checked={access.sheets}
            onChange={(event) => onAccessChange("sheets", event.target.checked)}
            size="s"
          />
        </div>
      </div>
      <p aria-live="polite" className="google-connection-note">
        {access.docs || access.sheets
          ? "Preferences are stored in this UI session only; no Google access is granted."
          : "No agent edit access selected. Preferences stay in local UI state."}
      </p>
      <div className="google-api-section">
        <h3>APIs for future agent actions</h3>
        <ul className="google-api-list">
          {apiReferences.map(({ name, detail, url }) => (
            <li key={name}>
              <a href={url} rel="noreferrer" target="_blank">{name}</a>
              <span>{detail}</span>
            </li>
          ))}
        </ul>
      </div>
      <div className="google-scope-note">
        <strong>Suggested access</strong>
        <p>
          Use Google Picker with the per-file <code>drive.file</code> scope
          rather than requesting broad Drive access. OAuth requires a configured
          runtime and Google Cloud project.
        </p>
      </div>
      <Button disabled size="m" variant="outline">
        Connect Google account
      </Button>
      <p className="google-connection-note">
        This preview does not request consent, store tokens, select files, or
        read or modify Google data.
      </p>
    </section>
  );
}
