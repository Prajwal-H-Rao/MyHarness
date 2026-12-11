// Command server starts the LLM HTTP server.
// All LLM and context calls go through the auth server.
package main

import (
	"context"
	"errors"
	"log"
	"net/http"
	"os"
	"os/signal"
	"strings"
	"syscall"
	"time"

	"github.com/Prajwal-H-Rao/MyHarness/apps/llm-server/internal/authclient"
	"github.com/Prajwal-H-Rao/MyHarness/apps/llm-server/internal/contextconn"
	"github.com/Prajwal-H-Rao/MyHarness/apps/llm-server/internal/httpapi"
	"github.com/Prajwal-H-Rao/MyHarness/apps/llm-server/internal/llm"
)

func main() {
	loadDotEnv(".env")
	addr := listenAddr()

	authBaseURL := os.Getenv("AUTH_SERVER_URL")
	if authBaseURL == "" {
		authBaseURL = "http://localhost:4000"
	}
	authPermission := os.Getenv("AUTH_REQUIRED_PERMISSION")
	if authPermission == "" {
		authPermission = "llm:call"
	}

	providers := map[string]llm.Provider{}
	defaultProvider := "local"
	defaultModel := ""

	// Local LLM connector. OpenAI-compatible local endpoint.
	localBaseURL := os.Getenv("LOCAL_LLM_BASE_URL")
	if localBaseURL == "" {
		localBaseURL = "http://localhost:11434/v1" // Ollama default.
	}
	providers["local"] = llm.NewLocalLLMProvider(localBaseURL, os.Getenv("LOCAL_LLM_API_KEY"))

	// Remote provider. OpenAI-compatible. Optional. Keeps key server-side.
	if remoteBaseURL := os.Getenv("REMOTE_LLM_BASE_URL"); remoteBaseURL != "" {
		providers["remote"] = llm.NewOpenAICompatible("remote", remoteBaseURL, os.Getenv("REMOTE_LLM_API_KEY"))
	}

	// NVIDIA NIM provider. OpenAI-compatible. Key server-side. `nvidia`.
	// Base https://integrate.api.nvidia.com/v1. Key `NVIDIA_API_KEY` (or `NVIDIA_NIM_API_KEY`).
	nvidiaKey := os.Getenv("NVIDIA_API_KEY")
	if nvidiaKey == "" {
		nvidiaKey = os.Getenv("NVIDIA_NIM_API_KEY")
	}
	nvidiaBase := os.Getenv("NVIDIA_BASE_URL")
	if nvidiaBase == "" {
		nvidiaBase = "https://integrate.api.nvidia.com/v1"
	}
	if nvidiaKey != "" {
		providers["nvidia"] = llm.NewOpenAICompatible("nvidia", nvidiaBase, nvidiaKey)
	}
	if dp := os.Getenv("DEFAULT_PROVIDER"); dp != "" {
		defaultProvider = dp
	}
	defaultModel = os.Getenv("NVIDIA_MODEL")
	if defaultModel == "" && defaultProvider == "nvidia" {
		defaultModel = "meta/llama-3.1-8b-instruct"
	}

	registry := contextconn.NewRegistry()
	registry.Register(contextconn.NewLocalDocumentConnector(nil))

	handler := httpapi.NewServer(httpapi.Config{
		Auth:            authclient.New(authBaseURL, authPermission),
		Providers:       providers,
		DefaultProvider: defaultProvider,
		DefaultModel:    defaultModel,
		Context:         registry,
	})

	srv := &http.Server{Addr: addr, Handler: handler, ReadHeaderTimeout: 5 * time.Second}

	go func() {
		sigCh := make(chan os.Signal, 1)
		signal.Notify(sigCh, syscall.SIGINT, syscall.SIGTERM)
		<-sigCh
		ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		defer cancel()
		_ = srv.Shutdown(ctx)
	}()

	log.Printf("llm-server listening on http://%s (auth %s, provider %s)", addr, authBaseURL, defaultProvider)
	if err := srv.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
		log.Fatalf("llm-server: %v", err)
	}
}

func listenAddr() string {
	host := os.Getenv("LLM_HOST")
	if host == "" {
		host = "0.0.0.0"
	}
	port := os.Getenv("PORT")
	if port == "" {
		port = os.Getenv("LLM_PORT")
	}
	if port == "" {
		port = "4100"
	}
	return host + ":" + port
}

func loadDotEnv(path string) {
	data, err := os.ReadFile(path)
	if err != nil { return }
	for _, line := range strings.Split(string(data), "\n") {
		line = strings.TrimSpace(line)
		if line == "" || strings.HasPrefix(line, "#") { continue }
		k, v, ok := strings.Cut(line, "=")
		if !ok { continue }
		k = strings.TrimSpace(k)
		v = strings.Trim(strings.TrimSpace(v), "\"'")
		if k != "" { if _, exists := os.LookupEnv(k); !exists { _ = os.Setenv(k, v) } }
	}
}
