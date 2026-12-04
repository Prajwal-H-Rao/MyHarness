import type { FileTreeNode } from "../types/file-tree";

export const projectTree: FileTreeNode[] = [
  {
    name: "src",
    path: "/src",
    kind: "folder",
    children: [
      {
        name: "app",
        path: "/src/app",
        kind: "folder",
        children: [
          { name: "page.tsx", path: "/src/app/page.tsx", kind: "file" },
          { name: "layout.tsx", path: "/src/app/layout.tsx", kind: "file" },
        ],
      },
      {
        name: "features",
        path: "/src/features",
        kind: "folder",
        children: [
          {
            name: "agents",
            path: "/src/features/agents",
            kind: "folder",
            children: [
              {
                name: "AgentPanel.tsx",
                path: "/src/features/agents/AgentPanel.tsx",
                kind: "file",
              },
            ],
          },
          {
            name: "search",
            path: "/src/features/search",
            kind: "folder",
            children: [
              {
                name: "search-files.ts",
                path: "/src/features/search/search-files.ts",
                kind: "file",
              },
            ],
          },
          {
            name: "terminal",
            path: "/src/features/terminal",
            kind: "folder",
            children: [
              {
                name: "TerminalPanel.tsx",
                path: "/src/features/terminal/TerminalPanel.tsx",
                kind: "file",
              },
            ],
          },
          {
            name: "workspace",
            path: "/src/features/workspace",
            kind: "folder",
            children: [
              {
                name: "WorkspaceShell.tsx",
                path: "/src/features/workspace/WorkspaceShell.tsx",
                kind: "file",
              },
            ],
          },
        ],
      },
    ],
  },
  {
    name: ".github",
    path: "/.github",
    kind: "folder",
    children: [
      {
        name: "copilot-instructions.md",
        path: "/.github/copilot-instructions.md",
        kind: "file",
      },
      {
        name: "workflows",
        path: "/.github/workflows",
        kind: "folder",
        children: [
          {
            name: "test.yml",
            path: "/.github/workflows/test.yml",
            kind: "file",
          },
        ],
      },
    ],
  },
  { name: "package.json", path: "/package.json", kind: "file" },
  { name: "tsconfig.json", path: "/tsconfig.json", kind: "file" },
];
