// OpenAI-compatible provider. Works for remote APIs, NVIDIA NIM, and local servers.
// Keys are server-side. Error text never includes the key or the URL.

import type {
  ChatRequest,
  ChatResponse,
  EmbeddingRequest,
  EmbeddingResponse,
  Provider,
  Usage,
} from "./provider.js";

/** Default request timeout in milliseconds. */
const DEFAULT_TIMEOUT_MS = 120_000;

/** Calls any OpenAI-compatible HTTP API. */
export class OpenAICompatibleProvider implements Provider {
  private readonly providerName: string;
  private readonly baseUrl: string;
  private readonly apiKey: string;
  private readonly timeoutMs: number;

  constructor(providerName: string, baseUrl: string, apiKey = "", timeoutMs = DEFAULT_TIMEOUT_MS) {
    this.providerName = providerName;
    // Trim a trailing slash so path joins are clean.
    this.baseUrl = baseUrl.replace(/\/+$/, "");
    this.apiKey = apiKey;
    this.timeoutMs = timeoutMs;
  }

  /** Provider name. */
  name(): string {
    return this.providerName;
  }

  /** Call {base}/chat/completions. */
  async chat(request: ChatRequest): Promise<ChatResponse> {
    const payload: Record<string, unknown> = {
      model: request.model,
      messages: request.messages,
    };
    if (request.temperature !== undefined) {
      payload.temperature = request.temperature;
    }
    if (request.maxTokens !== undefined) {
      payload.max_tokens = request.maxTokens;
    }

    const body = await this.post("/chat/completions", payload);
    let parsed: {
      model?: string;
      choices?: { message?: { content?: string }; finish_reason?: string }[];
      usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number };
    };
    try {
      parsed = JSON.parse(body) as typeof parsed;
    } catch {
      throw new Error("decode chat response");
    }

    const usage: Usage = {
      promptTokens: parsed.usage?.prompt_tokens ?? 0,
      completionTokens: parsed.usage?.completion_tokens ?? 0,
      totalTokens: parsed.usage?.total_tokens ?? 0,
    };
    const choice = parsed.choices?.[0];
    return {
      model: parsed.model ?? request.model,
      provider: this.providerName,
      content: choice?.message?.content ?? "",
      stopReason: choice?.finish_reason,
      usage,
    };
  }

  /** Call {base}/embeddings. One vector per input is enforced by the caller. */
  async embeddings(request: EmbeddingRequest): Promise<EmbeddingResponse> {
    const body = await this.post("/embeddings", { model: request.model, input: request.inputs });
    let parsed: { model?: string; data?: { embedding?: number[] }[] };
    try {
      parsed = JSON.parse(body) as typeof parsed;
    } catch {
      throw new Error("decode embeddings response");
    }
    const embeddings = (parsed.data ?? []).map((entry) => entry.embedding ?? []);
    return { model: parsed.model ?? request.model, provider: this.providerName, embeddings };
  }

  /** POST JSON. Returns the body text. Throws sanitized errors. */
  private async post(path: string, payload: unknown): Promise<string> {
    let url: URL;
    try {
      url = new URL(this.baseUrl + path);
    } catch {
      // Do not echo the malformed URL. It can contain credentials.
      throw new Error("invalid provider request");
    }

    let response: Response;
    try {
      response = await fetch(url, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          ...(this.apiKey !== "" ? { authorization: `Bearer ${this.apiKey}` } : {}),
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(this.timeoutMs),
      });
    } catch {
      // Do not echo transport details.
      throw new Error("provider request failed");
    }

    const text = await response.text().catch(() => "");
    if (!response.ok) {
      // Do not pass the provider body through. It can carry secrets.
      throw new Error(`provider status ${response.status}`);
    }
    return text;
  }
}
