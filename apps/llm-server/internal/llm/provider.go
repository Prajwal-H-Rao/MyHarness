// Package llm defines provider-neutral LLM interfaces and types.
package llm

import "context"

// Message is one chat message. Role is "system", "user", or "assistant".
type Message struct {
	Role    string `json:"role"`
	Content string `json:"content"`
}

// ChatRequest is a provider-neutral chat request.
type ChatRequest struct {
	Model       string    `json:"model"`
	Messages    []Message `json:"messages"`
	Temperature *float64  `json:"temperature,omitempty"`
	MaxTokens   *int      `json:"maxTokens,omitempty"`
}

// ChatResponse is a provider-neutral chat response.
type ChatResponse struct {
	Model      string `json:"model"`
	Provider   string `json:"provider"`
	Content    string `json:"content"`
	StopReason string `json:"stopReason,omitempty"`
	// Usage tokens. Zero when the provider does not report it.
	Usage Usage `json:"usage"`
}

// Usage reports token counts.
type Usage struct {
	PromptTokens     int `json:"promptTokens"`
	CompletionTokens int `json:"completionTokens"`
	TotalTokens      int `json:"totalTokens"`
}

// EmbeddingRequest asks for embeddings for one or more inputs.
type EmbeddingRequest struct {
	Model  string   `json:"model"`
	Inputs []string `json:"inputs"`
}

// EmbeddingResponse returns one vector per input.
type EmbeddingResponse struct {
	Model      string      `json:"model"`
	Provider   string      `json:"provider"`
	Embeddings [][]float64 `json:"embeddings"`
}

// Provider is a backend that runs models. Keep keys server-side.
type Provider interface {
	// Name is a stable identifier. "local" or "remote".
	Name() string
	// Chat runs a chat completion.
	Chat(ctx context.Context, req ChatRequest) (ChatResponse, error)
	// Embeddings computes embeddings.
	Embeddings(ctx context.Context, req EmbeddingRequest) (EmbeddingResponse, error)
}
