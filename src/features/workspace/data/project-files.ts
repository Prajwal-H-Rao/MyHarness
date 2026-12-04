import type { WorkspaceFiles } from "../types/workspace";

export const projectFiles: WorkspaceFiles = {
  "/src/app/page.tsx": {
    language: "typescript",
    contents: `import { WorkspaceShell } from "@/features/workspace/WorkspaceShell";

export default function Home() {
  return <WorkspaceShell />;
}
`,
  },
  "/src/features/agents/AgentPanel.tsx": {
    language: "typescript",
    contents: `export function AgentPanel() {
  return (
    <aside aria-label="Agent controls">
      <OrchestratorToggle />
      <AgentList />
    </aside>
  );
}
`,
  },
  "/src/features/search/search-files.ts": {
    language: "typescript",
    contents: `export function searchFiles(files, query, mode) {
  const normalizedQuery = query.trim().toLowerCase();
  if (!normalizedQuery) return [];

  return Object.entries(files).flatMap(([path, file]) => {
    if (mode === "files") {
      return path.toLowerCase().includes(normalizedQuery) ? [path] : [];
    }

    return file.contents
      .split("\\n")
      .flatMap((line, index) =>
        line.toLowerCase().includes(normalizedQuery)
          ? [{ path, line: index + 1, text: line.trim() }]
          : [],
      );
  });
}
`,
  },
  "/src/features/terminal/TerminalPanel.tsx": {
    language: "typescript",
    contents: `import { FitAddon } from "@xterm/addon-fit";
import { Terminal } from "@xterm/xterm";

export function TerminalPanel() {
  const terminal = new Terminal();
  terminal.loadAddon(new FitAddon());
  terminal.write("Harness terminal ready");
}
`,
  },
  "/src/features/workspace/WorkspaceShell.tsx": {
    language: "typescript",
    contents: `export function WorkspaceShell() {
  const [theme, setTheme] = useState<ThemeMode>("dark");
  const [activeFile, setActiveFile] = useState("/src/app/page.tsx");

  return (
    <main className="workbench">
      <WorkspaceEditor file={activeFile} theme={theme} />
      <AgentPanel />
    </main>
  );
}
`,
  },
};
