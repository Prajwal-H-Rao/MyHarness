import type { EditorFile } from "@/features/editor/types/editor";

export type ThemeMode = "dark" | "light";
export type SidebarSection =
  | "explorer"
  | "search"
  | "github"
  | "knowledge"
  | "mcp";
export type WorkspaceSurface = "code" | "browser";
export type BottomTab = "terminal" | "runs";
export type WorkspaceFiles = Record<string, EditorFile>;
