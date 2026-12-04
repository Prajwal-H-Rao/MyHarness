import type { WorkspaceFiles } from "@/features/workspace/types/workspace";
import type { SearchMode, SearchResult } from "./types/search";

export function searchFiles(
  files: WorkspaceFiles,
  query: string,
  mode: SearchMode,
): SearchResult[] {
  const normalizedQuery = query.trim().toLowerCase();
  if (!normalizedQuery) return [];

  return Object.entries(files).flatMap(([path, file]) => {
    if (mode === "files") {
      return path.toLowerCase().includes(normalizedQuery) ? [{ path }] : [];
    }

    return file.contents.split("\n").flatMap((text, index) =>
      text.toLowerCase().includes(normalizedQuery)
        ? [{ path, line: index + 1, text: text.trim() }]
        : [],
    );
  });
}
