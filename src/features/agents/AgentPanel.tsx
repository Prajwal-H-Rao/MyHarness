"use client";

import {
  Avatar,
  Button,
  Input,
  Select,
  Tabs,
  Textarea,
  Toggle,
} from "@prajwalrao/me-wi";
import { useState } from "react";
import AddRoundedIcon from "@mui/icons-material/AddRounded";
import PlayArrowRoundedIcon from "@mui/icons-material/PlayArrowRounded";
import type { AgentPanelProps, HarnessAgent } from "./types/agents";
import type { AgentPanelTab } from "./types/agents";
import { agentProviders, modelsByProvider, taskTypes } from "./data/agents";

export function AgentPanel({
  agents,
  taskType,
  taskPrompt,
  orchestratorEnabled,
  runCount,
  onAgentUpdate,
  onAddAgent,
  onOrchestratorChange,
  onTaskTypeChange,
  onTaskPromptChange,
  onStartRun,
}: AgentPanelProps) {
  const [activeTab, setActiveTab] = useState<AgentPanelTab>("agents");
  const [instructionErrors, setInstructionErrors] = useState<Record<string, string>>({});
  const providerOptions = agentProviders.map((provider) => ({
    label: provider,
    value: provider,
  }));

  async function loadInstructions(agentId: string, file: File) {
    if (!file.name.toLowerCase().endsWith(".md")) {
      setInstructionErrors((current) => ({
        ...current,
        [agentId]: "Choose a Markdown file.",
      }));
      return;
    }

    try {
      const instructions = await file.text();
      onAgentUpdate(agentId, {
        instructions,
        instructionsFile: file.name,
      });
      setInstructionErrors((current) => {
        const next = { ...current };
        delete next[agentId];
        return next;
      });
    } catch {
      setInstructionErrors((current) => ({
        ...current,
        [agentId]: "Could not read this file. Choose it again to retry.",
      }));
    }
  }

  return (
    <aside aria-label="Agent controls" className="agents-panel">
      <div className="agent-heading">
        <span>Agent run</span>
        <span className="heading-count">{agents.length.toString().padStart(2, "0")} agents</span>
      </div>
      <div className="agent-controls">
        <div className="orchestrator-row">
          <div className="orchestrator-copy">
            <strong>Orchestrator</strong>
            <span>Route by task and complexity</span>
          </div>
          <Toggle
            aria-label="Orchestrator"
            checked={orchestratorEnabled}
            color="primary"
            onChange={(event) => onOrchestratorChange(event.target.checked)}
            size="s"
          />
        </div>
        <div className="provider-caption">
          {orchestratorEnabled
            ? "Automatic model selection is on"
            : "Set a provider for each agent"}
        </div>
        <label className="control-label" htmlFor="task-type">
          Task type
        </label>
        <Select
          aria-label="Task type"
          className="agent-provider"
          id="task-type"
          onChange={(event) => onTaskTypeChange(event.target.value as AgentPanelProps["taskType"])}
          options={taskTypes.map((type) => ({ label: type, value: type }))}
          size="s"
          value={taskType}
        />
        <label className="control-label" htmlFor="task-prompt">
          Task instructions
        </label>
        <Textarea
          aria-label="Task instructions"
          className="agent-task-prompt"
          id="task-prompt"
          onChange={(event) => onTaskPromptChange(event.target.value)}
          placeholder="Describe the outcome you want..."
          rows={3}
          value={taskPrompt}
        />
      </div>
      <div className="agent-tabs">
        <Tabs
          items={[
            { label: "Agents", value: "agents" },
            { label: "Run history", value: "runs" },
          ]}
          onChange={(value) => setActiveTab(value as AgentPanelTab)}
          size="s"
          tabsVariant="flat"
          value={activeTab}
        />
      </div>
      {activeTab === "agents" ? (
        <div className="agent-list">
          {agents.map((agent) => (
            <div className="agent-card" key={agent.id}>
              <div className="agent-name">
                <Avatar className="agent-avatar" size="s">
                  {agent.initials}
                </Avatar>
                <div className="agent-id">
                  <strong>{agent.name}</strong>
                  <span>{agent.role}</span>
                </div>
                <div
                  className={`agent-status${agent.status === "queued" ? " is-running" : ""}`}
                >
                  <span aria-hidden="true" className="agent-status-dot" />
                  {agent.status === "queued" ? "Queued" : "Idle"}
                </div>
              </div>
              <label className="control-label" htmlFor={`provider-${agent.id}`}>
                Model provider
              </label>
              <Select
                aria-label={`${agent.name} provider`}
                className="agent-provider"
                disabled={orchestratorEnabled}
                id={`provider-${agent.id}`}
                onChange={(event) => {
                  const provider = event.target.value as HarnessAgent["provider"];
                  onAgentUpdate(agent.id, {
                    provider,
                    model: modelsByProvider[provider][0],
                  });
                }}
                options={providerOptions}
                size="s"
                value={agent.provider}
              />
              <label className="control-label" htmlFor={`model-${agent.id}`}>
                Model
              </label>
              <Select
                aria-label={`${agent.name} model`}
                className="agent-provider"
                disabled={orchestratorEnabled}
                id={`model-${agent.id}`}
                onChange={(event) =>
                  onAgentUpdate(agent.id, { model: event.target.value })
                }
                options={modelsByProvider[agent.provider].map((model) => ({
                  label: model,
                  value: model,
                }))}
                size="s"
                value={agent.model}
              />
              <label className="control-label" htmlFor={`role-${agent.id}`}>
                Agent role
              </label>
              <Input
                aria-label={`${agent.name} role`}
                className="agent-provider"
                id={`role-${agent.id}`}
                onChange={(event) =>
                  onAgentUpdate(agent.id, { role: event.target.value })
                }
                size="s"
                value={agent.role}
              />
              <label className="control-label" htmlFor={`instructions-${agent.id}`}>
                Agent instructions
              </label>
              <input
                accept=".md,text/markdown"
                aria-label={`${agent.name} agent.md`}
                className="agent-instructions-input"
                id={`instructions-${agent.id}`}
                onChange={(event) => {
                  const file = event.currentTarget.files?.[0];
                  event.currentTarget.value = "";
                  if (file) void loadInstructions(agent.id, file);
                }}
                type="file"
              />
              <span
                aria-live="polite"
                className={instructionErrors[agent.id] ? "agent-instructions-error" : "agent-instructions-status"}
              >
                {instructionErrors[agent.id] ??
                  (agent.instructionsFile
                    ? `${agent.instructionsFile} loaded in this session`
                    : "No agent.md selected")}
              </span>
            </div>
          ))}
          <Button
            className="agent-run-button"
            onClick={onAddAgent}
            size="s"
            variant="outline"
          >
            <AddRoundedIcon />
            Add agent
          </Button>
        </div>
      ) : (
        <div className="agent-list">
          <div className="run-history">
            <strong>{runCount === 0 ? "No runs yet" : `Run ${runCount} queued`}</strong>
            <br />
            {runCount === 0
              ? "Start a run to see agent activity here."
              : "The UI is ready. Connect a backend runtime to execute agents."}
          </div>
        </div>
      )}
      <div className="agent-footer">
        <p>Provider settings are local until a runtime is connected.</p>
        <Button
          className="agent-run-button"
          color="primary"
          onClick={onStartRun}
          size="s"
          variant="solid"
        >
          <PlayArrowRoundedIcon />
          Start run
        </Button>
      </div>
    </aside>
  );
}
