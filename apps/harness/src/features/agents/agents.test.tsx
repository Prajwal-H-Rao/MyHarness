import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { initialAgents } from "./data/agents";
import { AgentPanel } from "./AgentPanel";
import type { TaskType } from "./types/agents";

function AgentPanelHarness() {
  const [agents, setAgents] = useState(initialAgents);
  const [orchestratorEnabled, setOrchestratorEnabled] = useState(true);
  const [runCount, setRunCount] = useState(0);
  const [taskType, setTaskType] = useState<TaskType>("Coding");
  const [taskPrompt, setTaskPrompt] = useState("");

  return (
    <AgentPanel
      agents={agents}
      taskType={taskType}
      taskPrompt={taskPrompt}
      onAddAgent={() =>
        setAgents((current) => [
          ...current,
          {
            id: "agent-new",
            name: "New agent",
            role: "Custom role",
            initials: "NA",
            provider: "Anthropic",
            model: "Claude Sonnet",
            status: "idle",
            useLocalModel: false,
            localEndpoint: "",
          },
        ])
      }
      onAgentUpdate={(id, updates) =>
        setAgents((current) =>
          current.map((agent) =>
            agent.id === id ? { ...agent, ...updates } : agent,
          ),
        )
      }
      onOrchestratorChange={setOrchestratorEnabled}
      onTaskTypeChange={setTaskType}
      onTaskPromptChange={setTaskPrompt}
      onStartRun={() => {
        setAgents((current) =>
          current.map((agent) => ({ ...agent, status: "queued" })),
        );
        setRunCount((count) => count + 1);
      }}
      orchestratorEnabled={orchestratorEnabled}
      runCount={runCount}
    />
  );
}

describe("AgentPanel", () => {
  it("routes model selection to each agent when orchestration is disabled", async () => {
    const user = userEvent.setup();
    render(<AgentPanelHarness />);

    await user.click(screen.getByRole("switch", { name: "Orchestrator" }));
    const provider = screen.getByRole("combobox", { name: "Planner provider" });
    expect(provider).toBeEnabled();
    await user.selectOptions(provider, "OpenAI");

    expect(screen.getByRole("combobox", { name: "Planner model" })).toHaveValue("GPT-4.1");
  });

  it("uses a per-agent local endpoint without replacing its saved provider", async () => {
    const user = userEvent.setup();
    render(<AgentPanelHarness />);

    const localToggle = screen.getByRole("switch", {
      name: "Planner use local model",
    });
    await user.click(localToggle);

    const endpoint = screen.getByRole("textbox", {
      name: "Planner local provider endpoint",
    });
    await user.type(endpoint, "http://localhost:1234/v1");
    expect(endpoint).toHaveValue("http://localhost:1234/v1");
    expect(
      screen.getByText("Local endpoint is UI-only; no connection is made."),
    ).toBeInTheDocument();

    await user.click(localToggle);
    expect(
      screen.queryByRole("textbox", {
        name: "Planner local provider endpoint",
      }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("combobox", { name: "Planner provider" }),
    ).toHaveValue("Anthropic");
  });

  it("allows agent customization and queues a run without claiming execution", async () => {
    const user = userEvent.setup();
    render(<AgentPanelHarness />);

    await user.click(screen.getByRole("button", { name: "Add agent" }));
    expect(screen.getByText("New agent")).toBeInTheDocument();

    const startRun = screen.getByRole("button", { name: "Start run" });
    expect(startRun).toHaveClass("run-button");
    await user.click(startRun);
    expect(screen.getAllByText("Queued")).toHaveLength(initialAgents.length + 1);
  });

  it("supports non-coding task types", async () => {
    const user = userEvent.setup();
    render(<AgentPanelHarness />);

    await user.selectOptions(
      screen.getByRole("combobox", { name: "Task type" }),
      "Job application",
    );
    expect(
      screen.getByRole("combobox", { name: "Task type" }),
    ).toHaveValue("Job application");
  });

  it("loads Markdown instructions for the selected agent only", async () => {
    render(<AgentPanelHarness />);
    const file = new File(["Review accessibility."], "agent.md", {
      type: "text/markdown",
    });
    Object.defineProperty(file, "text", {
      value: jest.fn().mockResolvedValue("Review accessibility."),
    });

    fireEvent.change(screen.getByLabelText("Planner agent.md"), {
      target: { files: [file] },
    });

    expect(
      await screen.findByText("agent.md loaded in this session"),
    ).toBeInTheDocument();
    expect(screen.getAllByText("No agent.md selected")).toHaveLength(
      initialAgents.length - 1,
    );
  });

  it("reports invalid Markdown files and file read failures", async () => {
    render(<AgentPanelHarness />);
    const input = screen.getByLabelText("Planner agent.md");

    fireEvent.change(input, {
      target: {
        files: [new File(["not markdown"], "instructions.txt", { type: "text/plain" })],
      },
    });
    expect(await screen.findByText("Choose a Markdown file.")).toBeInTheDocument();

    const unreadableFile = new File([""], "agent.md", { type: "text/markdown" });
    Object.defineProperty(unreadableFile, "text", {
      value: jest.fn().mockRejectedValue(new Error("read failed")),
    });
    fireEvent.change(input, { target: { files: [unreadableFile] } });

    expect(
      await screen.findByText("Could not read this file. Choose it again to retry."),
    ).toBeInTheDocument();
  });
});
