package httpapi

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"github.com/Prajwal-H-Rao/MyHarness/apps/auth-server/internal/auth"
	"github.com/Prajwal-H-Rao/MyHarness/apps/auth-server/internal/users"
)

func newTestServer() http.Handler {
	return NewServer(Config{Store: users.NewStore(""), JWTSecret: "test-secret", TokenTTL: time.Hour})
}

func doJSON(handler http.Handler, method, path string, body any, token string) *httptest.ResponseRecorder {
	var buf bytes.Buffer
	if body != nil {
		_ = json.NewEncoder(&buf).Encode(body)
	}
	req := httptest.NewRequest(method, path, &buf)
	req.Header.Set("Content-Type", "application/json")
	if token != "" {
		req.Header.Set("Authorization", "Bearer "+token)
	}
	rec := httptest.NewRecorder()
	handler.ServeHTTP(rec, req)
	return rec
}

func TestHealth(t *testing.T) {
	h := newTestServer()
	rec := doJSON(h, http.MethodGet, "/health", nil, "")
	if rec.Code != http.StatusOK {
		t.Fatalf("status = %d", rec.Code)
	}
}

func TestRegisterLoginMeAuthorizeFlow(t *testing.T) {
	h := newTestServer()

	// Register.
	rec := doJSON(h, http.MethodPost, "/auth/register", map[string]any{
		"email": "a@example.com", "password": "password123", "name": "A", "roles": []string{"admin"},
	}, "")
	if rec.Code != http.StatusCreated {
		t.Fatalf("register status = %d body=%s", rec.Code, rec.Body.String())
	}
	var reg tokenResponse
	_ = json.Unmarshal(rec.Body.Bytes(), &reg)
	if reg.AccessToken == "" {
		t.Fatal("no access token")
	}
	if len(reg.User.Roles) != 1 || reg.User.Roles[0] != "user" {
		t.Fatalf("self-assigned roles not ignored: %v", reg.User.Roles)
	}

	// Token verifies with the signing secret.
	claims, err := auth.Verify(reg.AccessToken, "test-secret", auth.VerifyOptions{})
	if err != nil {
		t.Fatal(err)
	}
	if claims.Subject != reg.User.ID {
		t.Fatalf("sub = %q", claims.Subject)
	}

	// Duplicate registration.
	rec = doJSON(h, http.MethodPost, "/auth/register", map[string]any{"email": "a@example.com", "password": "password123"}, "")
	if rec.Code != http.StatusConflict {
		t.Fatalf("duplicate status = %d", rec.Code)
	}

	// Login.
	rec = doJSON(h, http.MethodPost, "/auth/login", map[string]any{"email": "a@example.com", "password": "password123"}, "")
	if rec.Code != http.StatusOK {
		t.Fatalf("login status = %d", rec.Code)
	}
	var login tokenResponse
	_ = json.Unmarshal(rec.Body.Bytes(), &login)
	token := login.AccessToken

	// me.
	rec = doJSON(h, http.MethodGet, "/auth/me", nil, token)
	if rec.Code != http.StatusOK {
		t.Fatalf("me status = %d", rec.Code)
	}

	// verify.
	rec = doJSON(h, http.MethodPost, "/auth/verify", map[string]any{"token": token}, "")
	if rec.Code != http.StatusOK {
		t.Fatalf("verify status = %d", rec.Code)
	}

	// authorize with role user.
	rec = doJSON(h, http.MethodPost, "/auth/authorize", map[string]any{"role": "user", "permission": "workspace:read"}, token)
	if rec.Code != http.StatusOK {
		t.Fatalf("authorize status = %d body=%s", rec.Code, rec.Body.String())
	}

	// authorize with role admin -> forbidden.
	rec = doJSON(h, http.MethodPost, "/auth/authorize", map[string]any{"role": "admin"}, token)
	if rec.Code != http.StatusForbidden {
		t.Fatalf("forbidden status = %d", rec.Code)
	}
}

func TestWrongPassword401(t *testing.T) {
	h := newTestServer()
	_ = doJSON(h, http.MethodPost, "/auth/register", map[string]any{"email": "a@example.com", "password": "password123"}, "")
	rec := doJSON(h, http.MethodPost, "/auth/login", map[string]any{"email": "a@example.com", "password": "wrong-wrong"}, "")
	if rec.Code != http.StatusUnauthorized {
		t.Fatalf("status = %d", rec.Code)
	}
}

func TestMissingToken401(t *testing.T) {
	h := newTestServer()
	if rec := doJSON(h, http.MethodGet, "/auth/me", nil, ""); rec.Code != http.StatusUnauthorized {
		t.Fatalf("status = %d", rec.Code)
	}
}

func TestForgedToken401(t *testing.T) {
	h := newTestServer()
	forged, _ := auth.Sign(auth.Claims{Subject: "x", Roles: []string{"admin"}}, "attacker-secret", auth.SignOptions{})
	rec := doJSON(h, http.MethodGet, "/auth/me", nil, forged)
	if rec.Code != http.StatusUnauthorized {
		t.Fatalf("status = %d", rec.Code)
	}
}

func TestInvalidJSON400(t *testing.T) {
	h := newTestServer()
	req := httptest.NewRequest(http.MethodPost, "/auth/login", bytes.NewBufferString("{ not json"))
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, req)
	if rec.Code != http.StatusBadRequest {
		t.Fatalf("status = %d", rec.Code)
	}
}

func TestInvalidRegister400(t *testing.T) {
	h := newTestServer()
	rec := doJSON(h, http.MethodPost, "/auth/register", map[string]any{"email": "bad", "password": "short"}, "")
	if rec.Code != http.StatusBadRequest {
		t.Fatalf("status = %d", rec.Code)
	}
}

func TestUnknownRoute404(t *testing.T) {
	h := newTestServer()
	if rec := doJSON(h, http.MethodGet, "/nope", nil, ""); rec.Code != http.StatusNotFound {
		t.Fatalf("status = %d", rec.Code)
	}
}

func TestWrongMethod405(t *testing.T) {
	h := newTestServer()
	// net/http ServeMux returns 405 for known path + wrong method.
	if rec := doJSON(h, http.MethodGet, "/auth/login", nil, ""); rec.Code != http.StatusMethodNotAllowed {
		t.Fatalf("status = %d", rec.Code)
	}
}
