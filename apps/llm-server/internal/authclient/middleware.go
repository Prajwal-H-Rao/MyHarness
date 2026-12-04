// Package authclient enforces auth through the auth server.
// Every LLM and context call goes through the auth server.
// This service never trusts a client-supplied identity.
package authclient

import (
	"bytes"
	"context"
	"encoding/json"
	"net/http"
	"strings"
	"time"
)

// Client talks to apps/auth-server.
type Client struct {
	// BaseURL is the auth server root. e.g. http://localhost:4000.
	BaseURL string
	// Permission required. Default "llm:call".
	Permission string
	// HTTPClient is used for auth checks. Default 5s timeout.
	HTTPClient *http.Client
}

// New returns a client. baseURL empty uses http://localhost:4000.
func New(baseURL, permission string) *Client {
	if baseURL == "" {
		baseURL = "http://localhost:4000"
	}
	if permission == "" {
		permission = "llm:call"
	}
	return &Client{
		BaseURL:    strings.TrimRight(baseURL, "/"),
		Permission: permission,
		HTTPClient: &http.Client{Timeout: 5 * time.Second},
	}
}

func (c *Client) client() *http.Client {
	if c.HTTPClient != nil {
		return c.HTTPClient
	}
	return http.DefaultClient
}

// Middleware rejects requests that the auth server does not authorize.
func (c *Client) Middleware(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		token, ok := bearerToken(r)
		if !ok {
			writeError(w, http.StatusUnauthorized, "unauthorized", "missing Authorization header")
			return
		}
		if err := c.authorize(r.Context(), token); err != nil {
			status, code := http.StatusForbidden, "forbidden"
			if err == errUnauthorized {
				status, code = http.StatusUnauthorized, "unauthorized"
			}
			if err == errAuthServerUnavailable {
				status, code = http.StatusServiceUnavailable, "auth_server_unavailable"
			}
			writeError(w, status, code, err.Error())
			return
		}
		next.ServeHTTP(w, r)
	})
}

// errUnauthorized means auth server rejected the token.
var errUnauthorized = &authError{msg: "invalid token"}

// errAuthServerUnavailable means auth server could not be reached.
var errAuthServerUnavailable = &authError{msg: "auth server unavailable"}

type authError struct{ msg string }

func (e *authError) Error() string { return e.msg }

func (c *Client) authorize(ctx context.Context, token string) error {
	payload, _ := json.Marshal(map[string]string{"permission": c.Permission})
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, c.BaseURL+"/auth/authorize", bytes.NewReader(payload))
	if err != nil {
		// Auth server unavailable. Do not leak raw URL parse errors.
		return errAuthServerUnavailable
	}
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Authorization", "Bearer "+token)

	resp, err := c.client().Do(req)
	if err != nil {
		return errAuthServerUnavailable
	}
	defer resp.Body.Close()

	switch resp.StatusCode {
	case http.StatusOK:
		return nil
	case http.StatusUnauthorized:
		return errUnauthorized
	case http.StatusForbidden:
		return &authError{msg: "forbidden"}
	default:
		return errAuthServerUnavailable
	}
}

func writeError(w http.ResponseWriter, status int, code, message string) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(map[string]any{"error": map[string]string{"code": code, "message": message}})
}

func bearerToken(r *http.Request) (string, bool) {
	header := r.Header.Get("Authorization")
	if header == "" {
		return "", false
	}
	const prefix = "bearer "
	if len(header) <= len(prefix) || !strings.EqualFold(header[:len(prefix)], prefix) {
		return "", false
	}
	token := strings.TrimSpace(header[len(prefix):])
	return token, token != ""
}
