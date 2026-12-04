import type { EditorFile } from "@/features/editor/types/editor";

export type ThemeMode = "dark" | "light";
export type SidebarSection =
  | "explorer"
  | "search"
  | "github"
  | "knowledge"
  | "mcp";
export type WorkspaceSurface = "code" | "browser";
export type TabletWorkspaceView = "workspace" | "tools" | "agents";
export type BottomTab = "terminal" | "runs";
export type WorkspaceFiles = Record<string, EditorFile>;

export interface WorkspaceHeaderProps {
  theme: ThemeMode;
  activeSurface: WorkspaceSurface;
  onThemeToggle: () => void;
  onSurfaceChange: (surface: WorkspaceSurface) => void;
  onStartRun: () => void;
}

export interface ActivityRailProps {
  activeSection: SidebarSection;
  onSectionChange: (section: SidebarSection) => void;
  onOpenTerminal: () => void;
}

export interface TabletNavigationProps {
  activeView: TabletWorkspaceView;
  onViewChange: (view: TabletWorkspaceView) => void;
}
