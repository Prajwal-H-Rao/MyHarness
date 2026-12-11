// Package httpapi exposes the LLM server. net/http standard library.
// Every LLM and context route goes through the auth server first.
package httpapi

import (
	"net/http"

	"github.com/Prajwal-H-Rao/MyHarness/apps/llm-server/internal/authclient"
	"github.com/Prajwal-H-Rao/MyHarness/apps/llm-server/internal/contextconn"
	"github.com/Prajwal-H-Rao/MyHarness/apps/llm-server/internal/llm"
)

// Config configures the LLM HTTP API.
type Config struct {
	// Auth enforces auth through the auth server. Required for protected routes.
	Auth *authclient.Client
	// Providers maps provider name to provider. "local" and "remote".
	Providers map[string]llm.Provider
	// DefaultProvider is used when a request does not name one.
	DefaultProvider string
	// DefaultModel is used when a request omits model.
	DefaultModel string
	// Context holds context connectors.
	Context *contextconn.Registry
}

// NewServer builds an http.Handler.
func NewServer(cfg Config) http.Handler {
	if cfg.Context == nil {
		cfg.Context = contextconn.NewRegistry()
	}
	s := &server{cfg: cfg}
	auth := cfg.Auth
	if auth == nil {
		auth = authclient.New("", "")
	}

	mux := http.NewServeMux()
	// Path-only patterns. Check method inside. JSON 404 + 405.
	mux.HandleFunc("/health", only(http.MethodGet, http.HandlerFunc(s.handleHealth)))

	// All LLM and context calls go through the auth server.
	mux.Handle("/llm/chat", only(http.MethodPost, auth.Middleware(http.HandlerFunc(s.handleChat))))
	mux.Handle("/llm/embeddings", only(http.MethodPost, auth.Middleware(http.HandlerFunc(s.handleEmbeddings))))
	mux.Handle("/llm/providers", only(http.MethodGet, auth.Middleware(http.HandlerFunc(s.handleProviders))))
	mux.Handle("/context/resolve", only(http.MethodPost, auth.Middleware(http.HandlerFunc(s.handleContextResolve))))
	mux.Handle("/context/connectors", only(http.MethodGet, auth.Middleware(http.HandlerFunc(s.handleConnectors))))
	// Agent endpoints. JWT access token + auth-server authorization. `agents:run`.
	agentAuth := authclient.New(auth.BaseURL, "agents:run")
	mux.Handle("/agent/chat", only(http.MethodPost, agentAuth.Middleware(http.HandlerFunc(s.handleChat))))
	mux.Handle("/agent/run", only(http.MethodPost, agentAuth.Middleware(http.HandlerFunc(s.handleChat))))
	mux.HandleFunc("/", jsonNotFound)
	return mux
}

type server struct {
	cfg Config
}

func (s *server) handleHealth(w http.ResponseWriter, _ *http.Request) {
	writeJSON(w, http.StatusOK, map[string]string{"status": "ok"})
}

// chatBody is the /llm/chat request.
type chatBody struct {
	Provider     string                    `json:"provider"`
	Model        string                    `json:"model"`
	Messages     []llm.Message             `json:"messages"`
	Temperature  *float64                  `json:"temperature,omitempty"`
	MaxTokens    *int                      `json:"maxTokens,omitempty"`
	SystemPrompt string                    `json:"systemPrompt"`
	Context      []contextconn.ContextItem `json:"context,omitempty"`
	// Connectors names context connectors to resolve and inject.
	Connectors     []string                   `json:"connectors,omitempty"`
	ConnectorQuery contextconn.ConnectorQuery `json:"connectorQuery,omitempty"`
}

func (s *server) handleChat(w http.ResponseWriter, r *http.Request) {
	var body chatBody
	if err := readJSON(r, &body); err != nil {
		writeError(w, http.StatusBadRequest, "invalid_input", err.Error())
		return
	}
	provider, ok := s.provider(w, body.Provider)
	if !ok {
		return
	}
	model := body.Model
	if model == "" {
		model = s.cfg.DefaultModel
	}
	if model == "" {
		writeError(w, http.StatusBadRequest, "invalid_input", "model is required")
		return
	}

	// Context handling + context connector logic.
	items := append([]contextconn.ContextItem{}, body.Context...)
	for _, name := range body.Connectors {
		resolved, err := s.cfg.Context.Resolve(r.Context(), name, body.ConnectorQuery)
		if err != nil {
			writeError(w, http.StatusBadRequest, "connector_error", err.Error())
			return
		}
		items = append(items, resolved...)
	}
	messages := contextconn.BuildMessages(body.SystemPrompt, items, body.Messages)

	resp, err := provider.Chat(r.Context(), llm.ChatRequest{
		Model:       model,
		Messages:    messages,
		Temperature: body.Temperature,
		MaxTokens:   body.MaxTokens,
	})
	if err != nil {
		writeError(w, http.StatusBadGateway, "provider_error", err.Error())
		return
	}
	writeJSON(w, http.StatusOK, resp)
}

func (s *server) handleEmbeddings(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Provider string   `json:"provider"`
		Model    string   `json:"model"`
		Inputs   []string `json:"inputs"`
	}
	if err := readJSON(r, &body); err != nil {
		writeError(w, http.StatusBadRequest, "invalid_input", err.Error())
		return
	}
	provider, ok := s.provider(w, body.Provider)
	if !ok {
		return
	}
	model := body.Model
	if model == "" {
		model = s.cfg.DefaultModel
	}
	if model == "" {
		writeError(w, http.StatusBadRequest, "invalid_input", "model is required")
		return
	}
	resp, err := provider.Embeddings(r.Context(), llm.EmbeddingRequest{Model: model, Inputs: body.Inputs})
	if err != nil {
		writeError(w, http.StatusBadGateway, "provider_error", err.Error())
		return
	}
	writeJSON(w, http.StatusOK, resp)
}
