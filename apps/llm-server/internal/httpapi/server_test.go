package httpapi

import (
	"bytes"
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/Prajwal-H-Rao/MyHarness/apps/llm-server/internal/authclient"
	"github.com/Prajwal-H-Rao/MyHarness/apps/llm-server/internal/contextconn"
	"github.com/Prajwal-H-Rao/MyHarness/apps/llm-server/internal/llm"
)

// fakeProvider records the request and returns a canned response.
type fakeProvider struct{ lastMessages []llm.Message }

func (f *fakeProvider) Name() string { return "local" }
func (f *fakeProvider) Chat(_ context.Context, req llm.ChatRequest) (llm.ChatResponse, error) {
	f.lastMessages = req.Messages
	return llm.ChatResponse{Model: req.Model, Provider: "local", Content: "ok"}, nil
}
func (f *fakeProvider) Embeddings(_ context.Context, req llm.EmbeddingRequest) (llm.EmbeddingResponse, error) {
	return llm.EmbeddingResponse{Model: req.Model, Provider: "local", Embeddings: [][]float64{{1, 2}}}, nil
}

func newTestHandler(t *testing.T, fake *fakeProvider) (http.Handler, func()) {
	t.Helper()
	auth := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusOK)
		_, _ = w.Write([]byte(`{"authorized":true}`))
	}))
	reg := contextconn.NewRegistry()
	reg.Register(contextconn.NewLocalDocumentConnector(map[string]string{"doc": "reference text"}))
	h := NewServer(Config{
		Auth:            authclient.New(auth.URL, "llm:call"),
		Providers:       map[string]llm.Provider{"local": fake},
		DefaultProvider: "local",
		Context:         reg,
	})
	return h, auth.Close
}

func postJSON(h http.Handler, path string, body any, token string) *httptest.ResponseRecorder {
	var buf bytes.Buffer
	_ = json.NewEncoder(&buf).Encode(body)
	req := httptest.NewRequest(http.MethodPost, path, &buf)
	req.Header.Set("Content-Type", "application/json")
	if token != "" {
		req.Header.Set("Authorization", "Bearer "+token)
	}
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, req)
	return rec
}

func TestHealthNoAuth(t *testing.T) {
	h, done := newTestHandler(t, &fakeProvider{})
	defer done()
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, "/health", nil))
	if rec.Code != http.StatusOK {
		t.Fatalf("status = %d", rec.Code)
	}
}

func TestLLMRequiresAuth(t *testing.T) {
	h, done := newTestHandler(t, &fakeProvider{})
	defer done()
	rec := postJSON(h, "/llm/chat", map[string]any{"model": "m", "messages": []any{}}, "")
	if rec.Code != http.StatusUnauthorized {
		t.Fatalf("status = %d", rec.Code)
	}
}

func TestChatWithContextAndConnector(t *testing.T) {
	fake := &fakeProvider{}
	h, done := newTestHandler(t, fake)
	defer done()

	rec := postJSON(h, "/llm/chat", map[string]any{
		"model":      "m",
		"messages":   []map[string]string{{"role": "user", "content": "hi"}},
		"connectors": []string{"documents"},
		"context":    []map[string]string{{"source": "inline", "content": "extra"}},
	}, "token")
	if rec.Code != http.StatusOK {
		t.Fatalf("status = %d body=%s", rec.Code, rec.Body.String())
	}
	// System message should carry connector + inline context.
	if len(fake.lastMessages) < 2 {
		t.Fatalf("messages = %v", fake.lastMessages)
	}
	sys := fake.lastMessages[0].Content
	if !containsStr(sys, "reference text") || !containsStr(sys, "extra") {
		t.Fatalf("context not injected: %q", sys)
	}
}

func TestUnknownProvider400(t *testing.T) {
	h, done := newTestHandler(t, &fakeProvider{})
	defer done()
	rec := postJSON(h, "/llm/chat", map[string]any{"model": "m", "provider": "nope", "messages": []any{}}, "token")
	if rec.Code != http.StatusBadRequest {
		t.Fatalf("status = %d", rec.Code)
	}
}

func TestEmbeddings(t *testing.T) {
	h, done := newTestHandler(t, &fakeProvider{})
	defer done()
	rec := postJSON(h, "/llm/embeddings", map[string]any{"model": "e", "inputs": []string{"a"}}, "token")
	if rec.Code != http.StatusOK {
		t.Fatalf("status = %d", rec.Code)
	}
}

func TestProvidersAndConnectors(t *testing.T) {
	h, done := newTestHandler(t, &fakeProvider{})
	defer done()

	req := httptest.NewRequest(http.MethodGet, "/llm/providers", nil)
	req.Header.Set("Authorization", "Bearer token")
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("providers status = %d", rec.Code)
	}

	req = httptest.NewRequest(http.MethodGet, "/context/connectors", nil)
	req.Header.Set("Authorization", "Bearer token")
	rec = httptest.NewRecorder()
	h.ServeHTTP(rec, req)
	if rec.Code != http.StatusOK || !containsStr(rec.Body.String(), "documents") {
		t.Fatalf("connectors status=%d body=%s", rec.Code, rec.Body.String())
	}
}

func containsStr(s, sub string) bool {
	for i := 0; i+len(sub) <= len(s); i++ {
		if s[i:i+len(sub)] == sub {
			return true
		}
	}
	return false
}

func TestAgentEndpointsRequireToken(t *testing.T) {
	h, done := newTestHandler(t, &fakeProvider{})
	defer done()
	// no token -> 401
	rec := postJSON(h, "/agent/chat", map[string]any{"model": "m", "messages": []any{}}, "")
	if rec.Code != http.StatusUnauthorized {
		t.Fatalf("agent no token %d", rec.Code)
	}
	// with token -> reaches provider (fake auth returns 200)
	rec = postJSON(h, "/agent/run", map[string]any{"model": "m", "messages": []map[string]string{{"role": "user", "content": "hi"}}}, "token")
	if rec.Code != http.StatusOK {
		t.Fatalf("agent run %d %s", rec.Code, rec.Body.String())
	}
}
