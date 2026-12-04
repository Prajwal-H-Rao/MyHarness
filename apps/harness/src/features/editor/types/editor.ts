import type { ThemeMode } from "@/features/workspace/types/workspace";

export type EditorLanguage = "typescript" | "typescriptreact" | "json" | "markdown";

export interface EditorFile {
  language: EditorLanguage;
  contents: string;
}

export interface EditorPanelProps {
  activeFile: string;
  file: EditorFile;
  theme: ThemeMode;
}
