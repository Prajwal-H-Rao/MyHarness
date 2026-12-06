// Package httpapi exposes the auth server over HTTP. net/http standard library.
package httpapi

import (
	"errors"
	"net/http"
	"time"

	"github.com/Prajwal-H-Rao/MyHarness/apps/auth-server/internal/auth"
	"github.com/Prajwal-H-Rao/MyHarness/apps/auth-server/internal/users"
)

// maxBodyBytes limits request body size.
const maxBodyBytes = 64 * 1024

// Config configures the HTTP API.
type Config struct {
	// Store holds users. Required.
	Store *users.Store
	// JWTSecret signs and verifies tokens. Required.
	JWTSecret string
	// TokenTTL is access-token lifetime. Default 1h.
	TokenTTL time.Duration
	// Issuer sets and requires iss.
	Issuer string
	// Audience sets and requires aud.
	Audience string
	// OAuthSecret, if set, requires X-OAuth-Secret. Only next-auth server should call /auth/oauth.
	OAuthSecret string
	// CORSOrigin for browser calls.
	CORSOrigin string
	// Refresh holds refresh tokens. Created if nil.
	Refresh *auth.RefreshStore
	// RefreshTTL is refresh token lifetime. Default 24h.
	RefreshTTL time.Duration
}

// NewServer builds an http.Handler.
func NewServer(cfg Config) http.Handler {
	if cfg.TokenTTL <= 0 {
		cfg.TokenTTL = time.Hour
	}
	if cfg.RefreshTTL <= 0 {
		cfg.RefreshTTL = 24 * time.Hour
	}
	if cfg.Refresh == nil {
		cfg.Refresh = auth.NewRefreshStore()
	}
	s := &server{cfg: cfg}

	mux := http.NewServeMux()
	// Path-only patterns. Check method inside. JSON 404 + 405.
	mux.HandleFunc("/health", only(http.MethodGet, http.HandlerFunc(s.handleHealth)))
	mux.HandleFunc("/auth/register", only(http.MethodPost, http.HandlerFunc(s.handleRegister)))
	mux.HandleFunc("/auth/login", only(http.MethodPost, http.HandlerFunc(s.handleLogin)))
	mux.HandleFunc("/auth/me", only(http.MethodGet, http.HandlerFunc(s.handleMe)))
	mux.HandleFunc("/auth/verify", only(http.MethodPost, http.HandlerFunc(s.handleVerify)))
	mux.HandleFunc("/auth/authorize", only(http.MethodPost, http.HandlerFunc(s.handleAuthorize)))
	// Refresh + logout.
	mux.HandleFunc("/auth/refresh", only(http.MethodPost, http.HandlerFunc(s.handleRefresh)))
	mux.HandleFunc("/auth/logout", only(http.MethodPost, http.HandlerFunc(s.handleLogout)))
	// OAuth via next-auth. Not Google/GitHub backend endpoints. Generate auth + refresh.
	mux.HandleFunc("/auth/oauth", only(http.MethodPost, http.HandlerFunc(s.handleOAuthToken)))
	mux.HandleFunc("/", jsonNotFound)
	return withCORS(mux, cfg.CORSOrigin)
}

type server struct {
	cfg Config
}

// tokenResponse is returned by register and login.
type tokenResponse struct {
	User         users.PublicUser `json:"user"`
	AccessToken  string           `json:"accessToken"`
	RefreshToken string           `json:"refreshToken"`
	TokenType    string           `json:"tokenType"`
	ExpiresIn    int              `json:"expiresIn"`
}

func (s *server) handleHealth(w http.ResponseWriter, _ *http.Request) {
	writeJSON(w, http.StatusOK, map[string]string{"status": "ok"})
}

func (s *server) handleRegister(w http.ResponseWriter, r *http.Request) {
	body, err := readJSON(r)
	if err != nil {
		writeError(w, http.StatusBadRequest, "invalid_input", err.Error())
		return
	}
	// Extra fields, including roles, are ignored.
	in := users.RegisterInput{
		Email:    stringField(body, "email"),
		Password: stringField(body, "password"),
		Name:     stringField(body, "name"),
	}

	user, err := s.cfg.Store.Register(in)
	if err != nil {
		switch {
		case errors.Is(err, users.ErrUserExists):
			writeError(w, http.StatusConflict, "user_exists", err.Error())
		case errors.Is(err, users.ErrInvalidInput):
			writeError(w, http.StatusBadRequest, "invalid_input", err.Error())
		default:
			writeError(w, http.StatusInternalServerError, "internal_error", "internal server error")
		}
		return
	}

	stored, _ := s.cfg.Store.FindByID(user.ID)
	resp, err := s.issueTokens(stored, user)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "internal_error", "internal server error")
		return
	}
	writeJSON(w, http.StatusCreated, resp)
}

func (s *server) handleLogin(w http.ResponseWriter, r *http.Request) {
	body, err := readJSON(r)
	if err != nil {
		writeError(w, http.StatusBadRequest, "invalid_input", err.Error())
		return
	}
	email := stringField(body, "email")
	password := stringField(body, "password")

	user, err := s.cfg.Store.VerifyCredentials(email, password)
	if err != nil {
		writeError(w, http.StatusUnauthorized, "invalid_credentials", "email or password is incorrect")
		return
	}
	resp, err := s.issueTokens(user, user.Public())
	if err != nil {
		writeError(w, http.StatusInternalServerError, "internal_error", "internal server error")
		return
	}
	writeJSON(w, http.StatusOK, resp)
}

func (s *server) handleMe(w http.ResponseWriter, r *http.Request) {
	user, ok := s.authenticate(w, r)
	if !ok {
		return
	}
	writeJSON(w, http.StatusOK, map[string]users.PublicUser{"user": user.Public()})
}

func (s *server) handleVerify(w http.ResponseWriter, r *http.Request) {
	token, err := readJSON(r)
	if err != nil {
		writeError(w, http.StatusBadRequest, "invalid_input", err.Error())
		return
	}
	tok := stringField(token, "token")
	if tok == "" {
		if bearer, ok := bearerToken(r); ok {
			tok = bearer
		}
	}
	claims, err := auth.Verify(tok, s.cfg.JWTSecret, s.verifyOptions())
	if err != nil {
		writeTokenError(w, err)
		return
	}
	// Re-check the user in store. Reject a validly-signed token for a missing user.
	if _, found := s.cfg.Store.FindByID(claims.Subject); !found {
		writeError(w, http.StatusUnauthorized, "invalid_token", "user no longer exists")
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"valid": true, "claims": claims})
}

func (s *server) handleAuthorize(w http.ResponseWriter, r *http.Request) {
	user, ok := s.authenticate(w, r)
	if !ok {
		return
	}
	body, err := readJSON(r)
	if err != nil {
		writeError(w, http.StatusBadRequest, "invalid_input", err.Error())
		return
	}
	req := auth.Requirement{Role: stringField(body, "role"), Permission: stringField(body, "permission")}
	if err := auth.Authorize(user.Roles, req); err != nil {
		writeError(w, http.StatusForbidden, "forbidden", err.Error())
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"authorized": true, "user": user.Public()})
}
