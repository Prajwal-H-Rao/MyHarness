"use client";

import ExtensionOutlinedIcon from "@mui/icons-material/ExtensionOutlined";
import DescriptionOutlinedIcon from "@mui/icons-material/DescriptionOutlined";
import FolderOpenOutlinedIcon from "@mui/icons-material/FolderOpenOutlined";
import GitHubIcon from "@mui/icons-material/GitHub";
import MenuBookOutlinedIcon from "@mui/icons-material/MenuBookOutlined";
import SearchRoundedIcon from "@mui/icons-material/SearchRounded";
import TerminalRoundedIcon from "@mui/icons-material/TerminalRounded";
import { Tooltip } from "@prajwalrao/me-wi";
import type {
  ActivityRailProps,
  SidebarSection,
} from "./types/workspace";

const sections: {
  label: string;
  value: SidebarSection;
  icon: typeof FolderOpenOutlinedIcon;
}[] = [
  { label: "Explorer", value: "explorer", icon: FolderOpenOutlinedIcon },
  { label: "Search", value: "search", icon: SearchRoundedIcon },
  { label: "GitHub tree", value: "github", icon: GitHubIcon },
  { label: "Knowledge and memory", value: "knowledge", icon: MenuBookOutlinedIcon },
  { label: "MCP integrations", value: "mcp", icon: ExtensionOutlinedIcon },
];

export function ActivityRail({
  activeSection,
  activeSurface,
  onSectionChange,
  onOpenTerminal,
  onOpenGoogleWorkspace,
}: ActivityRailProps) {
  return (
    <nav aria-label="Workspace sections" className="activity-rail">
      {sections.map(({ label, value, icon: Icon }) => (
        <Tooltip content={label} key={value}>
          <button
            aria-label={label}
            aria-pressed={activeSection === value}
            className="activity-item"
            onClick={() => onSectionChange(value)}
            type="button"
          >
            <Icon />
          </button>
        </Tooltip>
      ))}
      <Tooltip content="Google Workspace">
        <button
          aria-label="Google Workspace"
          aria-pressed={activeSurface === "google-workspace"}
          className="activity-item"
          onClick={onOpenGoogleWorkspace}
          type="button"
        >
          <DescriptionOutlinedIcon />
        </button>
      </Tooltip>
      <span className="activity-spacer" />
      <Tooltip content="Terminal">
        <button
          aria-label="Open terminal"
          className="activity-item"
          onClick={onOpenTerminal}
          type="button"
        >
          <TerminalRoundedIcon />
        </button>
      </Tooltip>
    </nav>
  );
}
