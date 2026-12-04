import type { AgentProvider, HarnessAgent } from "../types/agents";
import type { TaskType } from "../types/agents";

export const initialAgents: HarnessAgent[] = [
  {
    id: "planner",
    name: "Planner",
    role: "Task breakdown",
    initials: "PL",
    provider: "Anthropic",
    model: "Claude Sonnet",
    status: "idle",
    useLocalModel: false,
    localEndpoint: "",
  },
  {
    id: "builder",
    name: "Builder",
    role: "Implementation",
    initials: "BL",
    provider: "OpenAI",
    model: "GPT-4.1",
    status: "idle",
    useLocalModel: false,
    localEndpoint: "",
  },
  {
    id: "reviewer",
    name: "Reviewer",
    role: "Code review",
    initials: "RV",
    provider: "Google",
    model: "Gemini 2.5 Pro",
    status: "idle",
    useLocalModel: false,
    localEndpoint: "",
  },
];

export const agentProviders: AgentProvider[] = [
  "Anthropic",
  "OpenAI",
  "Google",
  "Local",
];

export const modelsByProvider: Record<AgentProvider, string[]> = {
  Anthropic: ["Claude Sonnet", "Claude Opus"],
  OpenAI: ["GPT-4.1", "o3"],
  Google: ["Gemini 2.5 Pro", "Gemini Flash"],
  Local: ["Qwen 2.5 Coder", "Llama 3.3"],
};

export const taskTypes: TaskType[] = [
  "Coding",
  "Research",
  "Job application",
  "Browser task",
];
