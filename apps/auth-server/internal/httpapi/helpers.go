package httpapi

import (
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"strings"

	"github.com/Prajwal-H-Rao/MyHarness/apps/auth-server/internal/auth"
	"github.com/Prajwal-H-Rao/MyHarness/apps/auth-server/internal/users"
)

// authenticate verifies the Bearer token and loads the current user.
func (s *server) authenticate(w http.ResponseWriter, r *http.Request) (*users.User, bool) {
	token, ok := bearerToken(r)
	if !ok {
		writeError(w, http.StatusUnauthorized, "unauthorized", "missing Authorization header")
		return nil, false
	}
	claims, err := auth.Verify(token, s.cfg.JWTSecret, s.verifyOptions())
	if err != nil {
		writeTokenError(w, err)
		return nil, false
	}
	user, found := s.cfg.Store.FindByID(claims.Subject)
	if !found {
		writeError(w, http.StatusUnauthorized, "invalid_token", "user no longer exists")
		return nil, false
	}
	return user, true
}

// issueToken signs a token for a user.
func (s *server) issueToken(user *users.User) (string, error) {
	if user == nil {
		return "", errors.New("nil user")
	}
	claims := auth.Claims{
		Subject: user.ID,
		Email:   user.Email,
		Name:    user.Name,
		Roles:   append([]string{}, user.Roles...),
	}
	return auth.Sign(claims, s.cfg.JWTSecret, auth.SignOptions{
		TTL:      s.cfg.TokenTTL,
		Issuer:   s.cfg.Issuer,
		Audience: s.cfg.Audience,
	})
}

func (s *server) verifyOptions() auth.VerifyOptions {
	return auth.VerifyOptions{Issuer: s.cfg.Issuer, Audience: s.cfg.Audience}
}

// bearerToken extracts a Bearer token. Case-insensitive scheme.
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
	if token == "" {
		return "", false
	}
	return token, true
}

// readJSON reads a size-limited JSON object body.
func readJSON(r *http.Request) (map[string]json.RawMessage, error) {
	limited := http.MaxBytesReader(nil, r.Body, maxBodyBytes)
	data, err := io.ReadAll(limited)
	if err != nil {
		return nil, errors.New("request body too large or unreadable")
	}
	if len(strings.TrimSpace(string(data))) == 0 {
		return map[string]json.RawMessage{}, nil
	}
	var raw map[string]json.RawMessage
	if err := json.Unmarshal(data, &raw); err != nil {
		return nil, errors.New("request body must be a JSON object")
	}
	if raw == nil {
		return map[string]json.RawMessage{}, nil
	}
	return raw, nil
}

// stringField returns a string field or "".
func stringField(body map[string]json.RawMessage, key string) string {
	raw, ok := body[key]
	if !ok {
		return ""
	}
	var s string
	if err := json.Unmarshal(raw, &s); err != nil {
		return ""
	}
	return s
}

func writeJSON(w http.ResponseWriter, status int, body any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(body)
}

func writeError(w http.ResponseWriter, status int, code, message string) {
	writeJSON(w, status, map[string]any{"error": map[string]string{"code": code, "message": message}})
}

func writeTokenError(w http.ResponseWriter, err error) {
	if errors.Is(err, auth.ErrTokenExpired) {
		writeError(w, http.StatusUnauthorized, "token_expired", err.Error())
		return
	}
	writeError(w, http.StatusUnauthorized, "invalid_token", err.Error())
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

// issueTokens issues a JWT access token + refresh token.
func (s *server) issueTokens(user *users.User, public users.PublicUser) (tokenResponse, error) {
	access, err := s.issueToken(user)
	if err != nil {
		return tokenResponse{}, err
	}
	refresh, err := s.cfg.Refresh.Issue(user.ID, s.cfg.RefreshTTL, "")
	if err != nil {
		return tokenResponse{}, err
	}
	return tokenResponse{
		User:         public,
		AccessToken:  access,
		RefreshToken: refresh,
		TokenType:    "Bearer",
		ExpiresIn:    int(s.cfg.TokenTTL.Seconds()),
	}, nil
}

// withCORS adds CORS headers. Handles OPTIONS preflight.
func withCORS(handler http.Handler, origin string) http.Handler {
	if origin == "" {
		origin = "http://localhost:3000"
	}
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Access-Control-Allow-Origin", origin)
		w.Header().Set("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
		w.Header().Set("Access-Control-Allow-Headers", "Content-Type, Authorization, X-OAuth-Secret")
		w.Header().Set("Vary", "Origin")
		if r.Method == http.MethodOptions {
			w.WriteHeader(http.StatusNoContent)
			return
		}
		handler.ServeHTTP(w, r)
	})
}
