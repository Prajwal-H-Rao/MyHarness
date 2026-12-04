"use client";

import { Input, Select, Toggle } from "@prajwalrao/me-wi";
import { agentProviders, modelsByProvider } from "./data/agents";
import type { AgentModelSettingsProps, HarnessAgent } from "./types/agents";

export function AgentModelSettings({
  agent,
  orchestratorEnabled,
  onAgentUpdate,
}: AgentModelSettingsProps) {
  const providerOptions = agentProviders.map((provider) => ({
    label: provider,
    value: provider,
  }));

  return (
    <>
      <div className="agent-local-row">
        <span className="control-label">Use local model</span>
        <Toggle
          aria-label={`${agent.name} use local model`}
          checked={agent.useLocalModel}
          color="primary"
          onChange={(event) =>
            onAgentUpdate(agent.id, {
              useLocalModel: event.target.checked,
            })
          }
          size="s"
        />
      </div>
      {agent.useLocalModel ? (
        <>
          <label
            className="control-label"
            htmlFor={`local-endpoint-${agent.id}`}
          >
            Local provider endpoint
          </label>
          <Input
            aria-label={`${agent.name} local provider endpoint`}
            className="agent-provider"
            id={`local-endpoint-${agent.id}`}
            onChange={(event) =>
              onAgentUpdate(agent.id, {
                localEndpoint: event.target.value,
              })
            }
            placeholder="http://localhost:port"
            size="s"
            type="url"
            value={agent.localEndpoint}
          />
          <span className="agent-local-note">
            Local endpoint is UI-only; no connection is made.
          </span>
        </>
      ) : (
        <>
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
        </>
      )}
    </>
  );
}
