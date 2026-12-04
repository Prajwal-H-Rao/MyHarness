"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import { Badge, Button, Tabs, Tooltip } from "@prajwalrao/me-wi";
import AccountTreeOutlinedIcon from "@mui/icons-material/AccountTreeOutlined";
import CodeRoundedIcon from "@mui/icons-material/CodeRounded";
import DarkModeOutlinedIcon from "@mui/icons-material/DarkModeOutlined";
import ExtensionOutlinedIcon from "@mui/icons-material/ExtensionOutlined";
import FolderOpenOutlinedIcon from "@mui/icons-material/FolderOpenOutlined";
import GitHubIcon from "@mui/icons-material/GitHub";
import LightModeOutlinedIcon from "@mui/icons-material/LightModeOutlined";
import MenuBookOutlinedIcon from "@mui/icons-material/MenuBookOutlined";
import PlayArrowRoundedIcon from "@mui/icons-material/PlayArrowRounded";
import SearchRoundedIcon from "@mui/icons-material/SearchRounded";
import TerminalRoundedIcon from "@mui/icons-material/TerminalRounded";
import { AgentPanel } from "@/features/agents/AgentPanel";
import { initialAgents, modelsByProvider } from "@/features/agents/data/agents";
import type { HarnessAgent } from "@/features/agents/types/agents";
import { projectTree } from "@/features/explorer/data/tree";
import { ExplorerPanel } from "@/features/explorer/ExplorerPanel";
import { GitHubTreePanel } from "@/features/github/GitHubTreePanel";
import { BrowserPanel } from "@/features/browser/BrowserPanel";
import { KnowledgePanel } from "@/features/knowledge/KnowledgePanel";
import { McpPanel } from "@/features/mcp/McpPanel";
import { SearchPanel } from "@/features/search/SearchPanel";
import { EditorPanel } from "@/features/editor/EditorPanel";
import type { TaskType } from "@/features/agents/types/agents";
import { projectFiles } from "./data/project-files";
import type {
  BottomTab,
  SidebarSection,
  ThemeMode,
  WorkspaceSurface,
} from "./types/workspace";

const TerminalPanel = dynamic(
  () =>
    import("@/features/terminal/TerminalPanel").then(
      (module) => module.TerminalPanel,
    ),
  { ssr: false, loading: () => <div className="editor-loading">Loading terminal…</div> },
);

export function WorkspaceShell() {
  const [theme, setTheme] = useState<ThemeMode>("dark");
  const [activeSection, setActiveSection] =
    useState<SidebarSection>("explorer");
  const [activeSurface, setActiveSurface] = useState<WorkspaceSurface>("code");
  const [activeFile, setActiveFile] = useState("/src/app/page.tsx");
  const [bottomTab, setBottomTab] = useState<BottomTab>("terminal");
  const [runCount, setRunCount] = useState(0);
  const [agents, setAgents] = useState(initialAgents);
  const [orchestratorEnabled, setOrchestratorEnabled] = useState(true);
  const [taskType, setTaskType] = useState<TaskType>("Coding");
  const [recordingEnabled, setRecordingEnabled] = useState(false);

  const file = projectFiles[activeFile] ?? {
    language: "typescript" as const,
    contents: `// ${activeFile}\n// Connect a repository to load this file.`,
  };

  function updateAgent(id: string, updates: Partial<HarnessAgent>) {
    setAgents((current) =>
      current.map((agent) =>
        agent.id === id ? { ...agent, ...updates } : agent,
      ),
    );
  }

  function addAgent() {
    setAgents((current) => [
      ...current,
      {
        id: `agent-${current.length + 1}`,
        name: `Agent ${current.length + 1}`,
        role: "Custom role",
        initials: "AG",
        provider: "Anthropic",
        model: modelsByProvider.Anthropic[0],
        status: "idle",
      },
    ]);
  }

  function startRun() {
    setAgents((current) =>
      current.map((agent) => ({ ...agent, status: "queued" })),
    );
    setRunCount((count) => count + 1);
    setBottomTab("runs");
  }

  function renderSidebar() {
    switch (activeSection) {
      case "search":
        return (
          <SearchPanel files={projectFiles} onSelectFile={setActiveFile} />
        );
      case "github":
        return <GitHubTreePanel />;
      case "knowledge":
        return (
          <KnowledgePanel
            onRecordingChange={setRecordingEnabled}
            recordingEnabled={recordingEnabled}
          />
        );
      case "mcp":
        return <McpPanel />;
      default:
        return (
          <ExplorerPanel
            activeFile={activeFile}
            nodes={projectTree}
            onSelectFile={setActiveFile}
          />
        );
    }
  }

  return (
    <main className="workbench" data-theme={theme === "dark" ? "me-wi-dark" : "me-wi-light"}>
      <header className="topbar">
        <div className="topbar-left">
          <div aria-label="Harness" className="brand">
            <span className="brand-mark">
              <AccountTreeOutlinedIcon aria-hidden="true" />
            </span>
            <span>Harness</span>
          </div>
          <div className="repo-context">
            <GitHubIcon aria-hidden="true" fontSize="small" />
            <strong>myharness</strong>
            <span>/</span>
            <span>main</span>
            <Badge color="neutral" size="s" variant="soft">
              UI preview
            </Badge>
          </div>
        </div>
        <div className="surface-switch">
          <Tabs
            items={[
              { label: "Code", value: "code" },
              { label: "Browser", value: "browser" },
            ]}
            onChange={(value) => setActiveSurface(value as WorkspaceSurface)}
            size="s"
            tabsVariant="flat"
            value={activeSurface}
          />
        </div>
        <div className="topbar-right">
          <Tooltip content={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}>
            <Button
              aria-label="Toggle color theme"
              className="top-action"
              onClick={() => setTheme((current) => current === "dark" ? "light" : "dark")}
              size="s"
              variant="ghost"
            >
              {theme === "dark" ? <LightModeOutlinedIcon /> : <DarkModeOutlinedIcon />}
            </Button>
          </Tooltip>
          <Button
            className="run-button"
            onClick={startRun}
            size="s"
            variant="solid"
          >
            <PlayArrowRoundedIcon />
            <span className="run-button-label">Start run</span>
          </Button>
        </div>
      </header>

      <div className="workspace-grid">
        <nav aria-label="Workspace sections" className="activity-rail">
          <Tooltip content="Explorer">
            <button
              aria-label="Explorer"
              aria-pressed={activeSection === "explorer"}
              className="activity-item"
              onClick={() => setActiveSection("explorer")}
              type="button"
            >
              <FolderOpenOutlinedIcon />
            </button>
          </Tooltip>
          <Tooltip content="Search">
            <button
              aria-label="Search"
              aria-pressed={activeSection === "search"}
              className="activity-item"
              onClick={() => setActiveSection("search")}
              type="button"
            >
              <SearchRoundedIcon />
            </button>
          </Tooltip>
          <Tooltip content="GitHub tree">
            <button
              aria-label="GitHub tree"
              aria-pressed={activeSection === "github"}
              className="activity-item"
              onClick={() => setActiveSection("github")}
              type="button"
            >
              <GitHubIcon />
            </button>
          </Tooltip>
          <Tooltip content="Knowledge and memory">
            <button
              aria-label="Knowledge and memory"
              aria-pressed={activeSection === "knowledge"}
              className="activity-item"
              onClick={() => setActiveSection("knowledge")}
              type="button"
            >
              <MenuBookOutlinedIcon />
            </button>
          </Tooltip>
          <Tooltip content="MCP integrations">
            <button
              aria-label="MCP integrations"
              aria-pressed={activeSection === "mcp"}
              className="activity-item"
              onClick={() => setActiveSection("mcp")}
              type="button"
            >
              <ExtensionOutlinedIcon />
            </button>
          </Tooltip>
          <span className="activity-spacer" />
          <Tooltip content="Terminal">
            <button
              aria-label="Open terminal"
              className="activity-item"
              onClick={() => setBottomTab("terminal")}
              type="button"
            >
              <TerminalRoundedIcon />
            </button>
          </Tooltip>
        </nav>

        <section aria-label="File and search sidebar" className="side-panel">
          {renderSidebar()}
        </section>

        <section aria-label="Editor and terminal" className="editor-column">
          {activeSurface === "code" ? (
            <EditorPanel activeFile={activeFile} file={file} theme={theme} />
          ) : (
            <BrowserPanel />
          )}
          <section aria-label="Terminal and run history" className="terminal-panel">
            <div className="terminal-title">
              <div className="terminal-tabs">
                <div className="toolbar-group">
                  <Button
                    aria-pressed={bottomTab === "terminal"}
                    className="top-action"
                    onClick={() => setBottomTab("terminal")}
                    size="s"
                    variant="ghost"
                  >
                    <TerminalRoundedIcon />
                    Terminal
                  </Button>
                  <Button
                    aria-pressed={bottomTab === "runs"}
                    className="top-action"
                    onClick={() => setBottomTab("runs")}
                    size="s"
                    variant="ghost"
                  >
                    <CodeRoundedIcon />
                    Runs
                    {runCount > 0 && <span className="run-count">{runCount}</span>}
                  </Button>
                </div>
              </div>
              <div className="toolbar-group">
                <Button
                  aria-label="Clear terminal"
                  className="top-action"
                  onClick={() => setBottomTab("terminal")}
                  size="s"
                  variant="ghost"
                >
                  <span aria-hidden="true">⌫</span>
                </Button>
              </div>
            </div>
            <div className="terminal-area">
              {bottomTab === "terminal" ? (
                <TerminalPanel />
              ) : (
                <div className="run-history">
                  <strong>
                    {runCount === 0 ? "No active run" : `Run ${runCount} queued`}
                  </strong>
                  <br />
                  {runCount === 0
                    ? "Start a run from the agent panel to review its activity."
                    : "The UI is ready. Connect a backend runtime to execute agents."}
                </div>
              )}
            </div>
          </section>
          <footer className="statusbar">
            <div className="status-items">
              <span>main*</span>
              <span>
                <AccountTreeOutlinedIcon aria-hidden="true" /> 0 changes
              </span>
            </div>
            <div className="status-items">
              <span>
                {activeSurface === "code"
                  ? "TypeScript JSX"
                  : "Browser runtime offline"}
              </span>
              <span>UTF-8</span>
              <span>Ln 1, Col 1</span>
            </div>
          </footer>
        </section>

        <AgentPanel
          agents={agents}
          taskType={taskType}
          onAddAgent={addAgent}
          onAgentUpdate={updateAgent}
          onOrchestratorChange={setOrchestratorEnabled}
          onTaskTypeChange={setTaskType}
          onStartRun={startRun}
          orchestratorEnabled={orchestratorEnabled}
          runCount={runCount}
        />
      </div>
    </main>
  );
}
