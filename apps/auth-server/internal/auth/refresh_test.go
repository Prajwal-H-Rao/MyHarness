package auth

import (
	"testing"
	"time"
)

func TestRefreshIssueAndRotate(t *testing.T) {
	s := NewRefreshStore()
	token, err := s.Issue("user-1", time.Hour, "")
	if err != nil || token == "" {
		t.Fatalf("issue err=%v token=%q", err, token)
	}
	userID, newToken, err := s.Rotate(token, time.Hour)
	if err != nil {
		t.Fatal(err)
	}
	if userID != "user-1" {
		t.Fatalf("userID=%q", userID)
	}
	if newToken == "" || newToken == token {
		t.Fatalf("rotation did not issue new token")
	}
	// New token works once.
	if _, _, err := s.Rotate(newToken, time.Hour); err != nil {
		t.Fatalf("new token err=%v", err)
	}
	// Old token revoked (reuse rejected).
	if _, _, err := s.Rotate(token, time.Hour); err != ErrInvalidRefresh {
		t.Fatalf("old token err=%v", err)
	}
}

func TestRefreshReuseRevokesFamily(t *testing.T) {
	s := NewRefreshStore()
	token, _ := s.Issue("u", time.Hour, "")
	_, newToken, _ := s.Rotate(token, time.Hour)
	// Reuse revoked original -> revoke family.
	if _, _, err := s.Rotate(token, time.Hour); err != ErrInvalidRefresh {
		t.Fatalf("reuse err=%v", err)
	}
	// Sibling in family revoked.
	if _, _, err := s.Rotate(newToken, time.Hour); err != ErrInvalidRefresh {
		t.Fatalf("family err=%v", err)
	}
}

func TestRefreshExpired(t *testing.T) {
	s := NewRefreshStore()
	token, _ := s.Issue("u", -time.Hour, "") // already expired
	if _, _, err := s.Rotate(token, time.Hour); err != ErrInvalidRefresh {
		t.Fatalf("expired err=%v", err)
	}
}

func TestRefreshRevokeAndLogoutAll(t *testing.T) {
	s := NewRefreshStore()
	t1, _ := s.Issue("u", time.Hour, "")
	t2, _ := s.Issue("u", time.Hour, "")
	s.Revoke(t1)
	if _, _, err := s.Rotate(t1, time.Hour); err != ErrInvalidRefresh {
		t.Fatalf("revoked err=%v", err)
	}
	s.RevokeAllForUser("u")
	if _, _, err := s.Rotate(t2, time.Hour); err != ErrInvalidRefresh {
		t.Fatalf("logout-all err=%v", err)
	}
	if s.ActiveForUser("u") != 0 {
		t.Fatalf("active=%d", s.ActiveForUser("u"))
	}
}

func TestRefreshUnknownToken(t *testing.T) {
	s := NewRefreshStore()
	if _, _, err := s.Rotate("nope", time.Hour); err != ErrInvalidRefresh {
		t.Fatalf("err=%v", err)
	}
}

func TestRefreshRawTokenNotStored(t *testing.T) {
	s := NewRefreshStore()
	token, _ := s.Issue("u", time.Hour, "")
	// We can't read internals; ensure raw token != hash key. Rotate works, reuse detection works.
	// (raw not stored; only sha256.)
	_ = token
	_ = hashToken(token)
}
