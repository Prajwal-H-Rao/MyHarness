package llm

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"strings"
	"time"
)

// OpenAICompatible talks to any OpenAI-compatible HTTP API.
// It backs both remote providers and local LLM servers.
type OpenAICompatible struct {
	// ProviderName is returned by Name. "local" or "remote".
	ProviderName string
	// BaseURL is the API root, e.g. http://localhost:11434/v1. Trailing slash trimmed.
	BaseURL string
	// APIKey is optional. Sent as Bearer. Keep off the browser; keep in this server.
	APIKey string
	// HTTPClient is used for outbound calls. Defaults to a 120s client.
	HTTPClient *http.Client
}

// NewOpenAICompatible returns a provider.
func NewOpenAICompatible(name, baseURL, apiKey string) *OpenAICompatible {
	return &OpenAICompatible{
		ProviderName: name,
		BaseURL:      strings.TrimRight(baseURL, "/"),
		APIKey:       apiKey,
		HTTPClient:   &http.Client{Timeout: 120 * time.Second},
	}
}

// Name returns the provider name.
func (p *OpenAICompatible) Name() string { return p.ProviderName }

func (p *OpenAICompatible) client() *http.Client {
	if p.HTTPClient != nil {
		return p.HTTPClient
	}
	return http.DefaultClient
}

// Chat calls {BaseURL}/chat/completions.
func (p *OpenAICompatible) Chat(ctx context.Context, req ChatRequest) (ChatResponse, error) {
	payload := map[string]any{
		"model":    req.Model,
		"messages": req.Messages,
	}
	if req.Temperature != nil {
		payload["temperature"] = *req.Temperature
	}
	if req.MaxTokens != nil {
		payload["max_tokens"] = *req.MaxTokens
	}

	body, err := p.post(ctx, "/chat/completions", payload)
	if err != nil {
		return ChatResponse{}, err
	}

	var parsed struct {
		Model   string `json:"model"`
		Choices []struct {
			Message      Message `json:"message"`
			FinishReason string  `json:"finish_reason"`
		} `json:"choices"`
		Usage struct {
			PromptTokens     int `json:"prompt_tokens"`
			CompletionTokens int `json:"completion_tokens"`
			TotalTokens      int `json:"total_tokens"`
		} `json:"usage"`
	}
	if err := json.Unmarshal(body, &parsed); err != nil {
		return ChatResponse{}, fmt.Errorf("decode chat response: %w", err)
	}
	resp := ChatResponse{
		Model:    parsed.Model,
		Provider: p.ProviderName,
		Usage: Usage{
			PromptTokens:     parsed.Usage.PromptTokens,
			CompletionTokens: parsed.Usage.CompletionTokens,
			TotalTokens:      parsed.Usage.TotalTokens,
		},
	}
	if resp.Model == "" {
		resp.Model = req.Model
	}
	if len(parsed.Choices) > 0 {
		resp.Content = parsed.Choices[0].Message.Content
		resp.StopReason = parsed.Choices[0].FinishReason
	}
	return resp, nil
}

// Embeddings calls {BaseURL}/embeddings.
func (p *OpenAICompatible) Embeddings(ctx context.Context, req EmbeddingRequest) (EmbeddingResponse, error) {
	payload := map[string]any{"model": req.Model, "input": req.Inputs}
	body, err := p.post(ctx, "/embeddings", payload)
	if err != nil {
		return EmbeddingResponse{}, err
	}

	var parsed struct {
		Model string `json:"model"`
		Data  []struct {
			Embedding []float64 `json:"embedding"`
		} `json:"data"`
	}
	if err := json.Unmarshal(body, &parsed); err != nil {
		return EmbeddingResponse{}, fmt.Errorf("decode embeddings response: %w", err)
	}
	resp := EmbeddingResponse{Model: parsed.Model, Provider: p.ProviderName}
	if resp.Model == "" {
		resp.Model = req.Model
	}
	for _, d := range parsed.Data {
		resp.Embeddings = append(resp.Embeddings, d.Embedding)
	}
	return resp, nil
}

func (p *OpenAICompatible) post(ctx context.Context, path string, payload any) ([]byte, error) {
	data, err := json.Marshal(payload)
	if err != nil {
		return nil, err
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, p.BaseURL+path, bytes.NewReader(data))
	if err != nil {
		// Do not leak a raw url.Parse error or embedded credentials.
		return nil, fmt.Errorf("invalid provider request")
	}
	req.Header.Set("Content-Type", "application/json")
	if p.APIKey != "" {
		req.Header.Set("Authorization", "Bearer "+p.APIKey)
	}
	resp, err := p.client().Do(req)
	if err != nil {
		// Do not echo transport details or URLs.
		return nil, fmt.Errorf("provider request failed")
	}
	defer resp.Body.Close()
	body, err := io.ReadAll(io.LimitReader(resp.Body, 8*1024*1024))
	if err != nil {
		return nil, err
	}
	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		// Do not pass provider response body through. It can carry secrets.
		return nil, fmt.Errorf("provider status %d", resp.StatusCode)
	}
	return body, nil
}
