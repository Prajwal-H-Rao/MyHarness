export type AgentProvider = "Anthropic" | "OpenAI" | "Google" | "Local";
export type AgentStatus = "idle" | "queued";
export type AgentPanelTab = "agents" | "runs";
export type TaskType = "Coding" | "Research" | "Job application" | "Browser task";

export interface HarnessAgent {
  id: string;
  name: string;
  role: string;
  initials: string;
  provider: AgentProvider;
  model: string;
  status: AgentStatus;
  useLocalModel: boolean;
  localEndpoint: string;
  instructionsFile?: string;
  instructions?: string;
}

export interface AgentPanelProps {
  agents: HarnessAgent[];
  taskType: TaskType;
  taskPrompt: string;
  orchestratorEnabled: boolean;
  runCount: number;
  onAgentUpdate: (id: string, updates: Partial<HarnessAgent>) => void;
  onAddAgent: () => void;
  onOrchestratorChange: (enabled: boolean) => void;
  onTaskTypeChange: (taskType: TaskType) => void;
  onTaskPromptChange: (taskPrompt: string) => void;
  onStartRun: () => void;
}

export interface AgentModelSettingsProps {
  agent: HarnessAgent;
  orchestratorEnabled: boolean;
  onAgentUpdate: (id: string, updates: Partial<HarnessAgent>) => void;
}
