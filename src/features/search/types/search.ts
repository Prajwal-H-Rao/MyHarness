import type { WorkspaceFiles } from "@/features/workspace/types/workspace";

export type SearchMode = "files" | "code";

export interface SearchResult {
  path: string;
  line?: number;
  text?: string;
}

export interface SearchPanelProps {
  files: WorkspaceFiles;
  onSelectFile: (path: string) => void;
}
