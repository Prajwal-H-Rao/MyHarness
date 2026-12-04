import { projectFiles } from "@/features/workspace/data/project-files";
import { searchFiles } from "./search-files";

describe("searchFiles", () => {
  it("finds file paths case-insensitively and ignores surrounding whitespace", () => {
    expect(searchFiles(projectFiles, "  AGENTPANEL  ", "files")).toEqual([
      { path: "/src/features/agents/AgentPanel.tsx" },
    ]);
  });

  it("returns matching code lines with one-based line numbers", () => {
    expect(searchFiles(projectFiles, "WorkspaceShell", "code")).toEqual([
      {
        path: "/src/app/page.tsx",
        line: 1,
        text: 'import { WorkspaceShell } from "@/features/workspace/WorkspaceShell";',
      },
      {
        path: "/src/app/page.tsx",
        line: 4,
        text: "return <WorkspaceShell />;",
      },
      {
        path: "/src/features/workspace/WorkspaceShell.tsx",
        line: 1,
        text: "export function WorkspaceShell() {",
      },
    ]);
  });

  it("returns no results for blank or unmatched queries", () => {
    expect(searchFiles(projectFiles, "  ", "code")).toEqual([]);
    expect(searchFiles(projectFiles, "not-in-the-workspace", "files")).toEqual([]);
  });
});
