// Express LLM server. All routes except /health go through the auth server.

import express, { type Express, type RequestHandler } from "express";
import type { Provider } from "./llm/provider.js";
import type { ContextItem, ConnectorQuery } from "./contextconn/connector.js";
import { ConnectorRegistry } from "./contextconn/registry.js";
import { buildMessages } from "./contextconn/builder.js";
import { AuthClient } from "./authclient.js";
import {
  BadRequest,
  ConnectorError,
  KnownRoutes,
  cors,
  errorHandler,
  sendError,
} from "./errorhandling.js";

/** Config for the LLM app. */
export interface LLMServerConfig {
  /** Enforces auth through the auth server. */
  auth?: AuthClient;
  /** Providers by name: "local", "remote", "nvidia". */
  providers: Record<string, Provider>;
  /** Provider used when a request omits one. */
  defaultProvider: string;
  /** Model used when a request omits one. */
  defaultModel: string;
  /** Context connectors. */
  context?: ConnectorRegistry;
  /** CORS origin. */
  corsOrigin?: string;
}

/** Chat request body. */
interface ChatBody {
  provider?: string;
  model?: string;
  messages?: { role?: string; content?: string }[];
  temperature?: number;
  maxTokens?: number;
  systemPrompt?: string;
  context?: ContextItem[];
  connectors?: string[];
  connectorQuery?: ConnectorQuery;
}

function readObject(body: unknown): Record<string, unknown> {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    throw new BadRequest("request body must be a JSON object");
  }
  return body as Record<string, unknown>;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function optionalString(value: unknown, field: string): string | undefined {
  if (value === undefined) {
    return undefined;
  }
  if (typeof value !== "string") {
    throw new BadRequest(`${field} must be a string`);
  }
  return value;
}

function toMessages(messages: unknown): { role: string; content: string }[] {
  if (messages === undefined) {
    return [];
  }
  if (!Array.isArray(messages)) {
    throw new BadRequest("messages must be an array");
  }
  return messages.map((m) => {
    if (!isObject(m)) {
      throw new BadRequest("each message must be an object");
    }
    return { role: optionalString(m.role, "message role") ?? "user", content: optionalString(m.content, "message content") ?? "" };
  });
}

function toContextItems(context: unknown): ContextItem[] {
  if (context === undefined) {
    return [];
  }
  if (!Array.isArray(context)) {
    throw new BadRequest("context must be an array");
  }
  return context.map((item) => {
    if (!isObject(item) || typeof item.source !== "string" || typeof item.content !== "string") {
      throw new BadRequest("each context item needs source and content strings");
    }
    return { source: item.source, content: item.content };
  });
}

function toStringList(value: unknown, field: string): string[] {
  if (value === undefined) {
    return [];
  }
  if (!Array.isArray(value) || value.some((v) => typeof v !== "string")) {
    throw new BadRequest(`${field} must be an array of strings`);
  }
  return value as string[];
}

/** Validate a chat request body. Returns a typed body. */
function parseChatBody(raw: unknown): ChatBody {
  if (!isObject(raw)) {
    throw new BadRequest("request body must be a JSON object");
  }
  const connectorQuery = raw.connectorQuery;
  if (connectorQuery !== undefined && !isObject(connectorQuery)) {
    throw new BadRequest("connectorQuery must be an object");
  }
  return {
    provider: optionalString(raw.provider, "provider"),
    model: optionalString(raw.model, "model"),
    messages: toMessages(raw.messages),
    temperature: typeof raw.temperature === "number" ? raw.temperature : undefined,
    maxTokens: typeof raw.maxTokens === "number" ? raw.maxTokens : undefined,
    systemPrompt: optionalString(raw.systemPrompt, "systemPrompt") ?? "",
    context: toContextItems(raw.context),
    connectors: toStringList(raw.connectors, "connectors"),
    connectorQuery: connectorQuery as ConnectorQuery | undefined,
  };
}

/** Build the LLM Express app. */
export function createLLMServer(config: LLMServerConfig): Express {
  const context = config.context ?? new ConnectorRegistry();
  const auth = config.auth ?? new AuthClient();
  const app = express();
  const known = new KnownRoutes();
  app.disable("x-powered-by");
  app.use(cors(config.corsOrigin ?? "http://localhost:3000"));
  app.use(express.json({ limit: "1mb" }));

  const route = (method: "get" | "post", path: string, ...handlers: RequestHandler[]): void => {
    known.add(path, method.toUpperCase());
    app[method](path, ...handlers);
  };

  const providerFor = (name: string | undefined): Provider => {
    const chosen = name !== undefined && name !== "" ? name : config.defaultProvider;
    const provider = config.providers[chosen];
    if (provider === undefined) {
      throw new BadRequest(`unknown provider: ${chosen}`);
    }
    return provider;
  };

  const modelFor = (bodyModel: string | undefined): string => {
    const model = bodyModel !== undefined && bodyModel !== "" ? bodyModel : config.defaultModel;
    if (model === "") {
      throw new BadRequest("model is required");
    }
    return model;
  };

  const resolveConnectors = async (names: string[], query: ConnectorQuery): Promise<ContextItem[]> => {
    const items: ContextItem[] = [];
    for (const name of names) {
      try {
        items.push(...(await context.resolve(name, query)));
      } catch (error) {
        throw new ConnectorError((error as Error).message);
      }
    }
    return items;
  };

  const runChat = async (body: ChatBody): Promise<unknown> => {
    const provider = providerFor(body.provider);
    const model = modelFor(body.model);
    const items = [
      ...(body.context ?? []),
      ...(await resolveConnectors(body.connectors ?? [], body.connectorQuery ?? { query: "" })),
    ];
    const messages = buildMessages(body.systemPrompt ?? "", items, toMessages(body.messages));
    return provider.chat({ model, messages, temperature: body.temperature, maxTokens: body.maxTokens });
  };

  route("get", "/health", (_req, res) => {
    res.json({ status: "ok" });
  });

  route("post", "/llm/chat", auth.middleware(), async (req, res) => {
    res.json(await runChat(parseChatBody(req.body)));
  });

  route("post", "/llm/embeddings", auth.middleware(), async (req, res) => {
    const body = readObject(req.body);
    const provider = providerFor(typeof body.provider === "string" ? body.provider : undefined);
    const model = modelFor(typeof body.model === "string" ? body.model : undefined);
    const inputs = Array.isArray(body.inputs)
      ? body.inputs.filter((i): i is string => typeof i === "string")
      : [];
    res.json(await provider.embeddings({ model, inputs }));
  });

  route("get", "/llm/providers", auth.middleware(), (_req, res) => {
    res.json({ providers: Object.keys(config.providers).sort(), default: config.defaultProvider });
  });

  route("post", "/context/resolve", auth.middleware(), async (req, res) => {
    const body = readObject(req.body);
    const connector = typeof body.connector === "string" ? body.connector : "";
    if (connector === "") {
      throw new BadRequest("connector is required");
    }
    const query = (body.query ?? { query: "" }) as ConnectorQuery;
    res.json({ items: await resolveConnectors([connector], query) });
  });

  route("get", "/context/connectors", auth.middleware(), (_req, res) => {
    res.json({ connectors: context.names() });
  });

  // Agent endpoints. Same access token + auth-server authorization. `agents:run`.
  const agentAuth = new AuthClient(auth.baseUrl, "agents:run", auth.timeoutMs);
  route("post", "/agent/chat", agentAuth.middleware(), async (req, res) => {
    res.json(await runChat(parseChatBody(req.body)));
  });
  route("post", "/agent/run", agentAuth.middleware(), async (req, res) => {
    res.json(await runChat(parseChatBody(req.body)));
  });

  app.use(known.handler());
  app.use(errorHandler);
  return app;
}

/** Re-export for callers that build their own errors. */
export { sendError };
