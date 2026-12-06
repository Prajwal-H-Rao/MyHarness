package httpapi

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/Prajwal-H-Rao/MyHarness/apps/auth-server/internal/users"
)

func TestRegisterLoginRefreshLogout(t *testing.T) {
	h := newTestServer()
	rec := doJSON(h, http.MethodPost, "/auth/register", map[string]any{"email": "a@example.com", "password": "password123"}, "")
	var reg tokenResponse
	_ = json.Unmarshal(rec.Body.Bytes(), &reg)
	if reg.AccessToken == "" || reg.RefreshToken == "" {
		t.Fatalf("register tokens missing")
	}
	rec = doJSON(h, http.MethodPost, "/auth/login", map[string]any{"email": "a@example.com", "password": "password123"}, "")
	var login tokenResponse
	_ = json.Unmarshal(rec.Body.Bytes(), &login)
	if login.RefreshToken == "" {
		t.Fatal("login refresh missing")
	}
	rec = doJSON(h, http.MethodPost, "/auth/refresh", map[string]any{"refreshToken": login.RefreshToken}, "")
	if rec.Code != http.StatusOK {
		t.Fatalf("refresh %d %s", rec.Code, rec.Body.String())
	}
	var refreshed tokenResponse
	_ = json.Unmarshal(rec.Body.Bytes(), &refreshed)
	if refreshed.AccessToken == "" || refreshed.RefreshToken == "" {
		t.Fatal("refresh tokens missing")
	}
	// reuse old -> family revoked
	rec = doJSON(h, http.MethodPost, "/auth/refresh", map[string]any{"refreshToken": login.RefreshToken}, "")
	if rec.Code != http.StatusUnauthorized {
		t.Fatalf("reuse %d", rec.Code)
	}
	rec = doJSON(h, http.MethodPost, "/auth/logout", map[string]any{"refreshToken": refreshed.RefreshToken}, refreshed.AccessToken)
	if rec.Code != http.StatusOK {
		t.Fatalf("logout %d", rec.Code)
	}
}

func TestOAuthTokenAfterNextAuth(t *testing.T) {
	h := NewServer(Config{Store: users.NewStore(""), JWTSecret: "test-secret", OAuthSecret: "shh"})
	req := httptest.NewRequest(http.MethodPost, "/auth/oauth", nil)
	_ = req
	rec := oauthReq(h, map[string]any{
		"provider": "google", "providerUserId": "ext-1", "email": "o@example.com", "name": "O", "emailVerified": true,
	}, "shh")
	if rec.Code != http.StatusOK {
		t.Fatalf("oauth %d %s", rec.Code, rec.Body.String())
	}
	var resp tokenResponse
	_ = json.Unmarshal(rec.Body.Bytes(), &resp)
	if resp.AccessToken == "" || resp.RefreshToken == "" {
		t.Fatal("oauth tokens missing")
	}
	// access token authorizes
	rec = doJSON(h, http.MethodPost, "/auth/authorize", map[string]any{"role": "user"}, resp.AccessToken)
	if rec.Code != http.StatusOK {
		t.Fatalf("authorize %d", rec.Code)
	}
}

func TestOAuthTokenRequiresProviderAndID(t *testing.T) {
	h := NewServer(Config{Store: users.NewStore(""), JWTSecret: "test-secret", OAuthSecret: "shh"})
	rec := oauthReq(h, map[string]any{"provider": "google"}, "shh")
	if rec.Code != http.StatusBadRequest {
		t.Fatalf("status %d", rec.Code)
	}
}

func TestOAuthTokenRequiresSecret(t *testing.T) {
	h := NewServer(Config{Store: users.NewStore(""), JWTSecret: "test-secret", OAuthSecret: "shh"})
	rec := oauthReq(h, map[string]any{"provider": "google", "providerUserId": "x"}, "wrong")
	if rec.Code != http.StatusUnauthorized {
		t.Fatalf("status %d", rec.Code)
	}
}

func oauthReq(h http.Handler, body any, secret string) *httptest.ResponseRecorder {
	var buf bytes.Buffer
	_ = json.NewEncoder(&buf).Encode(body)
	req := httptest.NewRequest(http.MethodPost, "/auth/oauth", &buf)
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("X-OAuth-Secret", secret)
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, req)
	return rec
}
