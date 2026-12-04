package httpapi

import (
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"sort"

	"github.com/Prajwal-H-Rao/MyHarness/apps/llm-server/internal/contextconn"
	"github.com/Prajwal-H-Rao/MyHarness/apps/llm-server/internal/llm"
)

// maxBodyBytes limits request body size.
const maxBodyBytes = 1 * 1024 * 1024

func (s *server) handleProviders(w http.ResponseWriter, _ *http.Request) {
	names := make([]string, 0, len(s.cfg.Providers))
	for name := range s.cfg.Providers {
		names = append(names, name)
	}
	sort.Strings(names)
	writeJSON(w, http.StatusOK, map[string]any{"providers": names, "default": s.cfg.DefaultProvider})
}

func (s *server) handleConnectors(w http.ResponseWriter, _ *http.Request) {
	writeJSON(w, http.StatusOK, map[string]any{"connectors": s.cfg.Context.Names()})
}

func (s *server) handleContextResolve(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Connector string                     `json:"connector"`
		Query     contextconn.ConnectorQuery `json:"query"`
	}
	if err := readJSON(r, &body); err != nil {
		writeError(w, http.StatusBadRequest, "invalid_input", err.Error())
		return
	}
	if body.Connector == "" {
		writeError(w, http.StatusBadRequest, "invalid_input", "connector is required")
		return
	}
	items, err := s.cfg.Context.Resolve(r.Context(), body.Connector, body.Query)
	if err != nil {
		writeError(w, http.StatusBadRequest, "connector_error", err.Error())
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"items": items})
}

// provider selects a provider. Writes an error and returns false on failure.
func (s *server) provider(w http.ResponseWriter, name string) (llm.Provider, bool) {
	if name == "" {
		name = s.cfg.DefaultProvider
	}
	p, ok := s.cfg.Providers[name]
	if !ok {
		writeError(w, http.StatusBadRequest, "unknown_provider", "unknown provider: "+name)
		return nil, false
	}
	return p, true
}

func readJSON(r *http.Request, dst any) error {
	limited := http.MaxBytesReader(nil, r.Body, maxBodyBytes)
	data, err := io.ReadAll(limited)
	if err != nil {
		return errors.New("request body too large or unreadable")
	}
	if len(data) == 0 {
		return nil
	}
	if err := json.Unmarshal(data, dst); err != nil {
		return errors.New("request body must be valid JSON")
	}
	return nil
}

func writeJSON(w http.ResponseWriter, status int, body any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(body)
}

func writeError(w http.ResponseWriter, status int, code, message string) {
	writeJSON(w, status, map[string]any{"error": map[string]string{"code": code, "message": message}})
}

// only rejects other methods with JSON 405.
func only(method string, h http.Handler) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		// GET also matches HEAD, matching net/http ServeMux.
		if r.Method != method && !(method == http.MethodGet && r.Method == http.MethodHead) {
			allow := method
			if method == http.MethodGet { // GET also matches HEAD.
				allow = "GET, HEAD"
			}
			w.Header().Set("Allow", allow)
			writeError(w, http.StatusMethodNotAllowed, "method_not_allowed", "method not allowed")
			return
		}
		h.ServeHTTP(w, r)
	}
}

// jsonNotFound returns JSON 404.
func jsonNotFound(w http.ResponseWriter, _ *http.Request) {
	writeError(w, http.StatusNotFound, "not_found", "not found")
}
