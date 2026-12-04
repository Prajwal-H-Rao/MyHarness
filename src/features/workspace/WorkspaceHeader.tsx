"use client";

import {
  Badge,
  Button,
  Tabs,
  Tooltip,
} from "@prajwalrao/me-wi";
import DarkModeOutlinedIcon from "@mui/icons-material/DarkModeOutlined";
import GitHubIcon from "@mui/icons-material/GitHub";
import HubOutlinedIcon from "@mui/icons-material/HubOutlined";
import LightModeOutlinedIcon from "@mui/icons-material/LightModeOutlined";
import PlayArrowRoundedIcon from "@mui/icons-material/PlayArrowRounded";
import type { WorkspaceHeaderProps } from "./types/workspace";

export function WorkspaceHeader({
  theme,
  activeSurface,
  onThemeToggle,
  onSurfaceChange,
  onStartRun,
}: WorkspaceHeaderProps) {
  return (
    <header className="topbar">
      <div className="topbar-left">
        <div aria-label="Harness" className="brand">
          <span className="brand-mark">
            <HubOutlinedIcon aria-hidden="true" />
          </span>
          <span>Harness</span>
          <span className="brand-subtitle">Model-agnostic workbench</span>
        </div>
        <div className="repo-context">
          <GitHubIcon aria-hidden="true" fontSize="small" />
          <strong>myharness</strong>
          <span>/</span>
          <span>main</span>
          <Badge color="neutral" size="s" variant="soft">
            UI preview
          </Badge>
        </div>
      </div>
      <div className="surface-switch">
        <Tabs
          items={[
            { label: "Code", value: "code" },
            { label: "Browser", value: "browser" },
            { label: "Google Workspace", value: "google-workspace" },
          ]}
          onChange={(value) => onSurfaceChange(value as WorkspaceHeaderProps["activeSurface"])}
          size="s"
          tabsVariant="flat"
          value={activeSurface}
        />
      </div>
      <div className="topbar-right">
        <Tooltip
          content={
            theme === "dark" ? "Switch to light mode" : "Switch to dark mode"
          }
          className="theme-toggle-tooltip"
          position="bottom"
        >
          <Button
            aria-label="Toggle color theme"
            className="top-action"
            onClick={onThemeToggle}
            size="s"
            variant="ghost"
          >
            {theme === "dark" ? (
              <LightModeOutlinedIcon />
            ) : (
              <DarkModeOutlinedIcon />
            )}
          </Button>
        </Tooltip>
        <Button
          className="run-button"
          onClick={onStartRun}
          size="s"
          variant="solid"
        >
          <PlayArrowRoundedIcon />
          <span className="run-button-label">Start run</span>
        </Button>
      </div>
    </header>
  );
}
