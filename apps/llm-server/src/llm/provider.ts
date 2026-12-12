// Provider-neutral LLM interfaces and types.

/** One chat message. Role is "system", "user", or "assistant". */
export interface Message {
  role: string;
  content: string;
}

/** Provider-neutral chat request. */
export interface ChatRequest {
  model: string;
  messages: Message[];
  temperature?: number;
  maxTokens?: number;
}

/** Token counts. Zero when a provider does not report them. */
export interface Usage {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
}

/** Provider-neutral chat response. */
export interface ChatResponse {
  model: string;
  provider: string;
  content: string;
  stopReason?: string;
  usage: Usage;
}

/** Embedding request. */
export interface EmbeddingRequest {
  model: string;
  inputs: string[];
}

/** One vector per input. */
export interface EmbeddingResponse {
  model: string;
  provider: string;
  embeddings: number[][];
}

/** A backend that runs models. Keys stay server-side. */
export interface Provider {
  /** Stable identifier. "local", "remote", or "nvidia". */
  name(): string;
  /** Run a chat completion. */
  chat(request: ChatRequest): Promise<ChatResponse>;
  /** Compute embeddings. */
  embeddings(request: EmbeddingRequest): Promise<EmbeddingResponse>;
}
