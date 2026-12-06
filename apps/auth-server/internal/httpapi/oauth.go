package httpapi

import (
	"encoding/json"
	"net/http"

	"github.com/Prajwal-H-Rao/MyHarness/apps/auth-server/internal/auth"
	"github.com/Prajwal-H-Rao/MyHarness/apps/auth-server/internal/oauth"
)

// handleRefresh rotates a refresh token. Rotation + reuse detection.
func (s *server) handleRefresh(w http.ResponseWriter, r *http.Request) {
	body, err := readJSON(r)
	if err != nil {
		writeError(w, http.StatusBadRequest, "invalid_input", err.Error())
		return
	}
	token := stringField(body, "refreshToken")
	if token == "" {
		writeError(w, http.StatusBadRequest, "invalid_input", "refreshToken is required")
		return
	}
	userID, newRefresh, err := s.cfg.Refresh.Rotate(token, s.cfg.RefreshTTL)
	if err != nil {
		writeError(w, http.StatusUnauthorized, "invalid_refresh_token", "invalid refresh token")
		return
	}
	user, found := s.cfg.Store.FindByID(userID)
	if !found {
		writeError(w, http.StatusUnauthorized, "invalid_refresh_token", "invalid refresh token")
		return
	}
	access, err := s.issueToken(user)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "internal_error", "internal server error")
		return
	}
	writeJSON(w, http.StatusOK, tokenResponse{
		User:         user.Public(),
		AccessToken:  access,
		RefreshToken: newRefresh,
		TokenType:    "Bearer",
		ExpiresIn:    int(s.cfg.TokenTTL.Seconds()),
	})
}

// handleLogout revokes the refresh token. `all` revokes every session for the user.
func (s *server) handleLogout(w http.ResponseWriter, r *http.Request) {
	body, _ := readJSON(r)
	token := stringField(body, "refreshToken")
	if token != "" {
		s.cfg.Refresh.Revoke(token)
	}
	if bearer, ok := bearerToken(r); ok {
		if claims, err := auth.Verify(bearer, s.cfg.JWTSecret, s.verifyOptions()); err == nil {
			if boolField(body, "all") || stringField(body, "all") == "true" {
				s.cfg.Refresh.RevokeAllForUser(claims.Subject)
			}
		}
	}
	writeJSON(w, http.StatusOK, map[string]bool{"ok": true})
}

// handleOAuthToken generates JWT access + refresh after successful next-auth OAuth.
// Body is a verified OAuth profile passed by the next-auth server. Not a provider callback.
func (s *server) handleOAuthToken(w http.ResponseWriter, r *http.Request) {
	// Shared secret required. Only the next-auth server should call this. AUTH_OAUTH_SECRET.
	if s.cfg.OAuthSecret == "" {
		writeError(w, http.StatusUnauthorized, "unauthorized", "oauth secret not configured")
		return
	}
	if !constantTimeEqual(r.Header.Get("X-OAuth-Secret"), s.cfg.OAuthSecret) {
		writeError(w, http.StatusUnauthorized, "unauthorized", "invalid oauth secret")
		return
	}

	body, err := readJSON(r)
	if err != nil {
		writeError(w, http.StatusBadRequest, "invalid_input", err.Error())
		return
	}
	profile := oauth.Profile{
		Provider:       stringField(body, "provider"),
		ProviderUserID: stringField(body, "providerUserId"),
		Email:          stringField(body, "email"),
		Name:           stringField(body, "name"),
		EmailVerified:  boolField(body, "emailVerified"),
	}
	// Also accept `providerAccountId`. next-auth naming.
	if profile.ProviderUserID == "" {
		profile.ProviderUserID = stringField(body, "providerAccountId")
	}
	if profile.Provider == "" || profile.ProviderUserID == "" {
		writeError(w, http.StatusBadRequest, "invalid_input", "provider and providerUserId are required")
		return
	}

	user, err := s.cfg.Store.OAuthLogin(profile.Provider, profile.ProviderUserID, profile.Email, profile.Name, profile.EmailVerified)
	if err != nil {
		writeError(w, http.StatusBadRequest, "oauth_failed", "oauth profile incomplete")
		return
	}
	resp, err := s.issueTokens(user, user.Public())
	if err != nil {
		writeError(w, http.StatusInternalServerError, "internal_error", "internal server error")
		return
	}
	writeJSON(w, http.StatusOK, resp)
}

// boolField reads a JSON bool (or "true").
func boolField(body map[string]json.RawMessage, key string) bool {
	raw, ok := body[key]
	if !ok {
		return false
	}
	var b bool
	if err := json.Unmarshal(raw, &b); err == nil {
		return b
	}
	var str string
	if err := json.Unmarshal(raw, &str); err == nil {
		return str == "true"
	}
	return false
}

func constantTimeEqual(a, b string) bool {
	if len(a) != len(b) {
		return false
	}
	var diff byte
	for i := 0; i < len(a); i++ {
		diff |= a[i] ^ b[i]
	}
	return diff == 0
}
