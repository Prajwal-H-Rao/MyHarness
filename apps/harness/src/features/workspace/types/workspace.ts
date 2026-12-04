import type { EditorFile } from "@/features/editor/types/editor";

export type ThemeMode = "dark" | "light";
export type SidebarSection =
  | "explorer"
  | "search"
  | "github"
  | "knowledge"
  | "mcp";
export type WorkspaceSurface = "code" | "browser" | "google-workspace";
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
  activeSurface: WorkspaceSurface;
  onSectionChange: (section: SidebarSection) => void;
  onOpenTerminal: () => void;
  onOpenGoogleWorkspace: () => void;
}

export interface TabletNavigationProps {
  activeView: TabletWorkspaceView;
  onViewChange: (view: TabletWorkspaceView) => void;
}
