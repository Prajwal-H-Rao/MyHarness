"use client";

import { useState } from "react";
import { Button, Input, Tabs } from "@prajwalrao/me-wi";
import ArrowForwardRoundedIcon from "@mui/icons-material/ArrowForwardRounded";
import DevicesOutlinedIcon from "@mui/icons-material/DevicesOutlined";
import type { BrowserMode } from "./types/browser";

const browserModes: { label: string; value: BrowserMode }[] = [
  { label: "Development", value: "development" },
  { label: "Task browser", value: "task" },
  { label: "Job applications", value: "jobs" },
];

const browserCopy: Record<BrowserMode, { title: string; description: string }> = {
  development: {
    title: "Development preview",
    description: "Open a local app preview when the browser runtime is connected.",
  },
  task: {
    title: "Task browser",
    description: "Give an agent a browser session for research and other web tasks.",
  },
  jobs: {
    title: "Job application workspace",
    description: "Review job pages and prepare application steps with an agent.",
  },
};

export function BrowserPanel() {
  const [mode, setMode] = useState<BrowserMode>("development");
  const [address, setAddress] = useState("http://localhost:3000");
  const [requestedAddress, setRequestedAddress] = useState("");
  const copy = browserCopy[mode];

  function requestNavigation(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setRequestedAddress(address.trim());
  }

  return (
    <section aria-label="In-harness browser" className="browser-workspace">
      <div className="browser-toolbar">
        <div className="browser-modes">
          <Tabs
            items={browserModes}
            onChange={(value) => setMode(value as BrowserMode)}
            size="s"
            tabsVariant="flat"
            value={mode}
          />
        </div>
        <form className="browser-address" onSubmit={requestNavigation}>
          <Input
            aria-label="Browser address"
            className="browser-address-input"
            onChange={(event) => setAddress(event.target.value)}
            placeholder="Enter a local preview URL or task URL"
            size="s"
            value={address}
          />
          <Button
            aria-label="Open browser address"
            className="browser-go"
            size="s"
            type="submit"
            variant="outline"
          >
            <ArrowForwardRoundedIcon />
          </Button>
        </form>
      </div>
      <div className="browser-canvas">
        <div className="browser-empty-state">
          <div className="browser-icon">
            <DevicesOutlinedIcon aria-hidden="true" />
          </div>
          <h2>{copy.title}</h2>
          <p>{copy.description}</p>
          {requestedAddress && (
            <p className="browser-request">
              Requested address: <strong>{requestedAddress}</strong>
            </p>
          )}
          <div aria-live="polite" className="runtime-notice">
            Browser runtime not connected. This UI does not load or submit web pages.
          </div>
        </div>
      </div>
    </section>
  );
}
