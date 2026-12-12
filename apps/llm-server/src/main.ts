// Process entry. Start the LLM server.

import { readFileSync } from "node:fs";
import { AuthClient } from "./authclient.js";
import { ConnectorRegistry } from "./contextconn/registry.js";
import { LocalDocumentConnector } from "./contextconn/local-document.js";
import { newLocalLLMProvider, newNvidiaProvider } from "./llm/local.js";
import { OpenAICompatibleProvider } from "./llm/openai-compatible.js";
import type { Provider } from "./llm/provider.js";
import { createLLMServer } from "./server.js";

/** Read KEY=VALUE lines. Does not override set vars. */
function loadDotEnv(path: string): void {
  let data: string;
  try {
    data = readFileSync(path, "utf8");
  } catch {
    return;
  }
  for (const line of data.split("\n")) {
    const trimmed = line.trim();
    if (trimmed === "" || trimmed.startsWith("#")) {
      continue;
    }
    const eq = trimmed.indexOf("=");
    if (eq === -1) {
      continue;
    }
    const key = trimmed.slice(0, eq).trim();
    const value = trimmed.slice(eq + 1).trim().replace(/^["']|["']$/g, "");
    if (key !== "" && process.env[key] === undefined) {
      process.env[key] = value;
    }
  }
}

function listenPort(): number {
  const raw = process.env.PORT ?? process.env.LLM_PORT ?? "4100";
  const port = Number(raw);
  return Number.isInteger(port) && port > 0 ? port : 4100;
}

function main(): void {
  loadDotEnv(".env");

  const authBaseUrl = process.env.AUTH_SERVER_URL ?? "http://localhost:4000";
  const permission = process.env.AUTH_REQUIRED_PERMISSION ?? "llm:call";

  const providers: Record<string, Provider> = {};
  providers.local = newLocalLLMProvider(
    process.env.LOCAL_LLM_BASE_URL ?? "http://localhost:11434/v1",
    process.env.LOCAL_LLM_API_KEY ?? "",
  );
  if (process.env.REMOTE_LLM_BASE_URL) {
    providers.remote = new OpenAICompatibleProvider(
      "remote",
      process.env.REMOTE_LLM_BASE_URL,
      process.env.REMOTE_LLM_API_KEY ?? "",
    );
  }
  const nvidiaKey = process.env.NVIDIA_API_KEY ?? process.env.NVIDIA_NIM_API_KEY ?? "";
  if (nvidiaKey !== "") {
    providers.nvidia = newNvidiaProvider(
      nvidiaKey,
      process.env.NVIDIA_BASE_URL ?? "https://integrate.api.nvidia.com/v1",
    );
  }

  let defaultProvider = process.env.DEFAULT_PROVIDER ?? "local";
  let defaultModel = process.env.NVIDIA_MODEL ?? "";
  if (defaultModel === "" && defaultProvider === "nvidia") {
    defaultModel = "meta/llama-3.1-8b-instruct";
  }
  if (providers[defaultProvider] === undefined) {
    defaultProvider = Object.keys(providers)[0] ?? "local";
  }

  const registry = new ConnectorRegistry();
  registry.register(new LocalDocumentConnector());

  const app = createLLMServer({
    auth: new AuthClient(authBaseUrl, permission),
    providers,
    defaultProvider,
    defaultModel,
    context: registry,
  });

  const port = listenPort();
  const host = process.env.LLM_HOST ?? "0.0.0.0";
  const server = app.listen(port, host, () => {
    console.log(`llm-server listening on http://${host}:${port} (provider ${defaultProvider})`);
  });

  const shutdown = (signal: string): void => {
    console.log(`llm-server received ${signal}. Closing.`);
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(1), 5000).unref();
  };
  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));
}

main();
