"use client";

import { useState } from "react";
import { Badge, Button, Input } from "@prajwalrao/me-wi";
import AddRoundedIcon from "@mui/icons-material/AddRounded";
import ExtensionOutlinedIcon from "@mui/icons-material/ExtensionOutlined";
import type { McpServer } from "./types/mcp";

export function McpPanel() {
  const [servers, setServers] = useState<McpServer[]>([]);
  const [name, setName] = useState("");
  const [endpoint, setEndpoint] = useState("");
  const [error, setError] = useState("");

  function saveServer(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const serverName = name.trim();
    const serverEndpoint = endpoint.trim();
    if (!serverName || !serverEndpoint) {
      setError("Enter a server name and a valid endpoint.");
      return;
    }

    setError("");
    setServers((current) => [
      ...current,
      {
        id: `${serverName}-${current.length}`,
        name: serverName,
        endpoint: serverEndpoint,
        status: "saved",
      },
    ]);
    setName("");
    setEndpoint("");
  }

  return (
    <>
      <div className="panel-heading">
        <span>MCP integrations</span>
        <Badge color="neutral" size="s" variant="soft">UI preview</Badge>
      </div>
      <div className="panel-content mcp-panel">
        <div className="knowledge-title">
          <strong>Model Context Protocol</strong>
          <span>Configure servers for tools and resources</span>
        </div>
        {servers.length === 0 ? (
          <div className="knowledge-empty">
            <ExtensionOutlinedIcon aria-hidden="true" />
            <span>No MCP servers configured.</span>
          </div>
        ) : (
          <ul className="mcp-server-list">
            {servers.map((server) => (
              <li className="mcp-server" key={server.id}>
                <div>
                  <strong>{server.name}</strong>
                  <span>{server.endpoint}</span>
                </div>
                <Badge color="warning" size="s" variant="soft">Not connected</Badge>
              </li>
            ))}
          </ul>
        )}
        <form className="connector-form" onSubmit={saveServer}>
          <label className="control-label" htmlFor="mcp-name">Server name</label>
          <Input
            aria-label="MCP server name"
            className="connector-input"
            id="mcp-name"
            onChange={(event) => setName(event.target.value)}
            placeholder="e.g. Documentation"
            required
            size="s"
            value={name}
          />
          <label className="control-label" htmlFor="mcp-endpoint">Server endpoint</label>
          <Input
            aria-label="MCP server endpoint"
            className="connector-input"
            id="mcp-endpoint"
            onChange={(event) => setEndpoint(event.target.value)}
            placeholder="https://server.example/mcp"
            required
            size="s"
            type="url"
            value={endpoint}
          />
          <Button
            className="connector-save"
            disabled={!name.trim() || !endpoint.trim()}
            size="s"
            type="submit"
            variant="outline"
          >
            <AddRoundedIcon />
            Save server
          </Button>
          {error && <p className="form-error" role="alert">{error}</p>}
        </form>
        <p className="knowledge-footnote">
          Server details stay in UI state. No connection or tool call is made.
        </p>
      </div>
    </>
  );
}
