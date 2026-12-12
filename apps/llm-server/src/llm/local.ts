// Local LLM connector logic.
// A local model server speaks the OpenAI-compatible API.
// Common servers: Ollama (http://localhost:11434/v1),
// LM Studio (http://localhost:1234/v1), vLLM (http://localhost:8000/v1).
// The API key is optional. The endpoint must be reachable from this runtime.

import { OpenAICompatibleProvider } from "./openai-compatible.js";
import type { Provider } from "./provider.js";

/** Connect to a local model endpoint. */
export function newLocalLLMProvider(baseUrl: string, apiKey = ""): Provider {
  return new OpenAICompatibleProvider("local", baseUrl, apiKey);
}

/** Connect to NVIDIA NIM. OpenAI-compatible. Key stays server-side. */
export function newNvidiaProvider(apiKey: string, baseUrl: string): Provider {
  return new OpenAICompatibleProvider("nvidia", baseUrl, apiKey);
}
