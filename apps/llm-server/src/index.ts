// Public API for @myharness/llm-server.

export type {
  Message,
  ChatRequest,
  ChatResponse,
  Usage,
  EmbeddingRequest,
  EmbeddingResponse,
  Provider,
} from "./llm/provider.js";
export { OpenAICompatibleProvider } from "./llm/openai-compatible.js";
export { newLocalLLMProvider, newNvidiaProvider } from "./llm/local.js";
export type { ContextItem, ConnectorQuery, Connector } from "./contextconn/connector.js";
export { ConnectorRegistry } from "./contextconn/registry.js";
export { LocalDocumentConnector } from "./contextconn/local-document.js";
export { buildMessages, SYSTEM_PROMPT_HEADER } from "./contextconn/builder.js";
export {
  AuthClient,
  DEFAULT_AUTH_SERVER_URL,
  DEFAULT_PERMISSION,
} from "./authclient.js";
export { createLLMServer, type LLMServerConfig } from "./server.js";
export {
  BadRequest,
  ConnectorError,
  KnownRoutes,
  cors,
  sendError,
  errorHandler,
} from "./errorhandling.js";
