package llm

import (
	"context"
	"net/http"
	"net/http/httptest"
	"testing"
)

func TestOpenAICompatibleChat(t *testing.T) {
	var gotAuth string
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		gotAuth = r.Header.Get("Authorization")
		w.Header().Set("Content-Type", "application/json")
		_, _ = w.Write([]byte(`{
			"model":"local-model",
			"choices":[{"message":{"role":"assistant","content":"hello"},"finish_reason":"stop"}],
			"usage":{"prompt_tokens":3,"completion_tokens":1,"total_tokens":4}
		}`))
	}))
	defer srv.Close()

	p := NewOpenAICompatible("local", srv.URL+"/v1", "key123")
	resp, err := p.Chat(context.Background(), ChatRequest{Model: "m", Messages: []Message{{Role: "user", Content: "hi"}}})
	if err != nil {
		t.Fatal(err)
	}
	if resp.Content != "hello" {
		t.Fatalf("content = %q", resp.Content)
	}
	if resp.Provider != "local" {
		t.Fatalf("provider = %q", resp.Provider)
	}
	if resp.Usage.TotalTokens != 4 {
		t.Fatalf("usage = %+v", resp.Usage)
	}
	if gotAuth != "Bearer key123" {
		t.Fatalf("auth header = %q", gotAuth)
	}
}

func TestOpenAICompatibleEmbeddings(t *testing.T) {
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		_, _ = w.Write([]byte(`{"model":"e","data":[{"embedding":[0.1,0.2]},{"embedding":[0.3,0.4]}]}`))
	}))
	defer srv.Close()

	p := NewOpenAICompatible("local", srv.URL, "")
	resp, err := p.Embeddings(context.Background(), EmbeddingRequest{Model: "e", Inputs: []string{"a", "b"}})
	if err != nil {
		t.Fatal(err)
	}
	if len(resp.Embeddings) != 2 || resp.Embeddings[1][0] != 0.3 {
		t.Fatalf("embeddings = %v", resp.Embeddings)
	}
}

func TestProviderErrorStatus(t *testing.T) {
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusInternalServerError)
		_, _ = w.Write([]byte("boom"))
	}))
	defer srv.Close()
	p := NewOpenAICompatible("local", srv.URL, "")
	if _, err := p.Chat(context.Background(), ChatRequest{Model: "m"}); err == nil {
		t.Fatal("expected error on 500")
	}
}

func TestLocalProviderName(t *testing.T) {
	p := NewLocalLLMProvider("http://localhost:11434/v1", "")
	if p.Name() != "local" {
		t.Fatalf("name = %q", p.Name())
	}
}
