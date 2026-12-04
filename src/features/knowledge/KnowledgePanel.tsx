"use client";

import { useState } from "react";
import { Badge, Button, Input, Select, Toggle } from "@prajwalrao/me-wi";
import AddRoundedIcon from "@mui/icons-material/AddRounded";
import InsertDriveFileOutlinedIcon from "@mui/icons-material/InsertDriveFileOutlined";
import type { ContextDocument, KnowledgePanelProps, VectorProvider } from "./types/knowledge";
import { vectorProviders } from "./data/vector-providers";

export function KnowledgePanel({
  recordingEnabled,
  onRecordingChange,
}: KnowledgePanelProps) {
  const [documents, setDocuments] = useState<ContextDocument[]>([]);
  const [provider, setProvider] = useState<VectorProvider>("Qdrant");
  const [endpoint, setEndpoint] = useState("");
  const [credential, setCredential] = useState("");
  const [savedLocally, setSavedLocally] = useState(false);

  function addDocuments(event: React.ChangeEvent<HTMLInputElement>) {
    const selected = Array.from(event.currentTarget.files ?? []);
    setDocuments((current) => [
      ...current,
      ...selected.map(({ name, size }) => ({ name, size })),
    ]);
    event.currentTarget.value = "";
  }

  function saveConnector(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSavedLocally(true);
    setCredential("");
  }

  return (
    <>
      <div className="panel-heading">
        <span>Knowledge & memory</span>
        <Badge color="neutral" size="s" variant="soft">Local UI</Badge>
      </div>
      <div className="panel-content knowledge-panel">
        <section className="knowledge-section">
          <div className="knowledge-title">
            <strong>Reference documents</strong>
            <span>Attach files to future task context</span>
          </div>
          <label className="upload-button">
            <AddRoundedIcon aria-hidden="true" />
            Choose documents
            <input
              accept=".md,.txt,.pdf,.doc,.docx,.csv"
              aria-label="Upload reference documents"
              multiple
              onChange={addDocuments}
              type="file"
            />
          </label>
          {documents.length ? (
            <ul className="document-list">
              {documents.map((document, index) => (
                <li className="document-item" key={`${document.name}-${index}`}>
                  <InsertDriveFileOutlinedIcon aria-hidden="true" />
                  <span>{document.name}</span>
                  <small>{Math.max(1, Math.round(document.size / 1024))} KB</small>
                </li>
              ))}
            </ul>
          ) : (
            <p className="knowledge-empty">No documents selected.</p>
          )}
          <p className="knowledge-footnote">
            Selection stays in this browser session; no upload service is connected.
          </p>
        </section>

        <section className="knowledge-section">
          <div className="knowledge-title">
            <strong>Long-term context</strong>
            <span>Vector database connector</span>
          </div>
          <form className="connector-form" onSubmit={saveConnector}>
            <label className="control-label" htmlFor="vector-provider">Provider</label>
            <Select
              aria-label="Vector database provider"
              className="connector-input"
              id="vector-provider"
              onChange={(event) => {
                setProvider(event.target.value as VectorProvider);
                setSavedLocally(false);
              }}
              options={vectorProviders.map((item) => ({ label: item, value: item }))}
              size="s"
              value={provider}
            />
            <label className="control-label" htmlFor="vector-endpoint">Endpoint</label>
            <Input
              aria-label="Vector database endpoint"
              className="connector-input"
              id="vector-endpoint"
              onChange={(event) => {
                setEndpoint(event.target.value);
                setSavedLocally(false);
              }}
              placeholder="https://your-vector-service"
              size="s"
              value={endpoint}
            />
            <label className="control-label" htmlFor="vector-credential">
              API key <span>(session only)</span>
            </label>
            <Input
              aria-label="Vector database API key"
              className="connector-input"
              id="vector-credential"
              onChange={(event) => {
                setCredential(event.target.value);
                setSavedLocally(false);
              }}
              placeholder="Not stored"
              size="s"
              type="password"
              value={credential}
            />
            <Button
              className="connector-save"
              disabled={!endpoint.trim()}
              size="s"
              type="submit"
              variant="outline"
            >
              Save connector settings
            </Button>
            {savedLocally && (
              <p aria-live="polite" className="knowledge-footnote">
                Settings saved locally. No database connection was made.
              </p>
            )}
          </form>
        </section>

        <section className="knowledge-section recording-section">
          <div className="orchestrator-row">
            <div className="knowledge-title">
              <strong>Behavior recording</strong>
              <span>Capture interaction patterns for future runs</span>
            </div>
            <Toggle
              aria-label="Behavior recording"
              checked={recordingEnabled}
              onChange={(event) => onRecordingChange(event.target.checked)}
              size="s"
            />
          </div>
          <p className="knowledge-footnote">
            {recordingEnabled
              ? "Enabled in local UI state; no activity is persisted."
              : "Off. Nothing is being recorded."}
          </p>
        </section>
      </div>
    </>
  );
}
