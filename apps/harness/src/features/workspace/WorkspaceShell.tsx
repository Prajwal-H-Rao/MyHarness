"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import { Button } from "@prajwalrao/me-wi";
import AccountTreeOutlinedIcon from "@mui/icons-material/AccountTreeOutlined";
import CodeRoundedIcon from "@mui/icons-material/CodeRounded";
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
import { GoogleWorkspacePanel } from "@/features/connectors/GoogleWorkspacePanel";
import { ActivityRail } from "./ActivityRail";
import { TabletNavigation } from "./TabletNavigation";
import { WorkspaceHeader } from "./WorkspaceHeader";
import type { TaskType } from "@/features/agents/types/agents";
import { projectFiles } from "./data/project-files";
import type {
  BottomTab,
  SidebarSection,
  TabletWorkspaceView,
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
  const [theme, setTheme] = useState<ThemeMode>("light");
  const [activeSection, setActiveSection] =
    useState<SidebarSection>("explorer");
  const [tabletView, setTabletView] =
    useState<TabletWorkspaceView>("workspace");
  const [activeSurface, setActiveSurface] = useState<WorkspaceSurface>("code");
  const [activeFile, setActiveFile] = useState("/src/app/page.tsx");
  const [bottomTab, setBottomTab] = useState<BottomTab>("terminal");
  const [runCount, setRunCount] = useState(0);
  const [agents, setAgents] = useState(initialAgents);
  const [orchestratorEnabled, setOrchestratorEnabled] = useState(true);
  const [taskType, setTaskType] = useState<TaskType>("Coding");
  const [taskPrompt, setTaskPrompt] = useState("");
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
        useLocalModel: false,
        localEndpoint: "",
      },
    ]);
  }

  function startRun() {
    setAgents((current) =>
      current.map((agent) => ({ ...agent, status: "queued" })),
    );
    setRunCount((count) => count + 1);
    setBottomTab("runs");
    setTabletView("workspace");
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
      <WorkspaceHeader
        activeSurface={activeSurface}
        onStartRun={startRun}
        onSurfaceChange={setActiveSurface}
        onThemeToggle={() =>
          setTheme((current) => (current === "dark" ? "light" : "dark"))
        }
        theme={theme}
      />

      <div className="workspace-grid" data-tablet-view={tabletView}>
        <TabletNavigation
          activeView={tabletView}
          onViewChange={setTabletView}
        />
        <ActivityRail
          activeSurface={activeSurface}
          activeSection={activeSection}
          onOpenTerminal={() => {
            setBottomTab("terminal");
            setTabletView("workspace");
          }}
          onOpenGoogleWorkspace={() => {
            setActiveSurface("google-workspace");
            setTabletView("workspace");
          }}
          onSectionChange={setActiveSection}
        />

        <section aria-label="File and search sidebar" className="side-panel">
          {renderSidebar()}
        </section>

        <section aria-label="Editor and terminal" className="editor-column">
          <div className="editor-surface-frame">
            {activeSurface === "code" && (
              <EditorPanel activeFile={activeFile} file={file} theme={theme} />
            )}
            {activeSurface === "browser" && <BrowserPanel />}
            <div hidden={activeSurface !== "google-workspace"}>
              <GoogleWorkspacePanel />
            </div>
          </div>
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
                  : activeSurface === "browser"
                    ? "Browser runtime offline"
                    : "Google Workspace UI preview"}
              </span>
              {activeSurface === "code" && (
                <>
                  <span>UTF-8</span>
                  <span>Ln 1, Col 1</span>
                </>
              )}
            </div>
          </footer>
        </section>

        <AgentPanel
          agents={agents}
          taskType={taskType}
          taskPrompt={taskPrompt}
          onAddAgent={addAgent}
          onAgentUpdate={updateAgent}
          onOrchestratorChange={setOrchestratorEnabled}
          onTaskTypeChange={setTaskType}
          onTaskPromptChange={setTaskPrompt}
          onStartRun={startRun}
          orchestratorEnabled={orchestratorEnabled}
          runCount={runCount}
        />
      </div>
    </main>
  );
}
