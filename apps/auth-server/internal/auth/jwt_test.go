package auth

import (
	"testing"
	"time"
)

func TestSignVerifyRoundTrip(t *testing.T) {
	claims := Claims{Subject: "user-1", Email: "a@example.com", Roles: []string{"user"}}
	token, err := Sign(claims, "secret", SignOptions{TTL: time.Hour})
	if err != nil {
		t.Fatal(err)
	}
	got, err := Verify(token, "secret", VerifyOptions{})
	if err != nil {
		t.Fatal(err)
	}
	if got.Subject != "user-1" {
		t.Fatalf("subject = %q", got.Subject)
	}
	if !HasRole(got.Roles, "user") {
		t.Fatalf("roles = %v", got.Roles)
	}
	if got.IssuedAt == 0 {
		t.Fatal("iat not set")
	}
	if got.Expiry == nil {
		t.Fatal("exp not set")
	}
}

func TestWrongSecretFails(t *testing.T) {
	token, _ := Sign(Claims{Subject: "u"}, "secret", SignOptions{})
	if _, err := Verify(token, "other", VerifyOptions{}); err != ErrInvalidToken {
		t.Fatalf("err = %v", err)
	}
}

func TestTamperedPayloadFails(t *testing.T) {
	token, _ := Sign(Claims{Subject: "u", Roles: []string{"user"}}, "secret", SignOptions{})
	// Forge a token with roles=admin but reuse signature. Not re-signed.
	forgedPayload := `{"sub":"u","roles":["admin"]}`
	parts := split(token)
	forged := parts[0] + "." + encodeSegment([]byte(forgedPayload)) + "." + parts[2]
	if _, err := Verify(forged, "secret", VerifyOptions{}); err != ErrInvalidToken {
		t.Fatalf("err = %v", err)
	}
}

func TestAlgNoneRejected(t *testing.T) {
	header := encodeSegment([]byte(`{"alg":"none","typ":"JWT"}`))
	body := encodeSegment([]byte(`{"sub":"u"}`))
	if _, err := Verify(header+"."+body+".", "secret", VerifyOptions{}); err != ErrInvalidToken {
		t.Fatalf("err = %v", err)
	}
}

func TestAlgConfusionRejected(t *testing.T) {
	header := encodeSegment([]byte(`{"alg":"HS512","typ":"JWT"}`))
	body := encodeSegment([]byte(`{"sub":"u"}`))
	if _, err := Verify(header+"."+body+".x", "secret", VerifyOptions{}); err != ErrInvalidToken {
		t.Fatalf("err = %v", err)
	}
}

func TestExpiredTokenFails(t *testing.T) {
	now := time.Unix(1000, 0)
	token, _ := Sign(Claims{Subject: "u"}, "secret", SignOptions{TTL: 10 * time.Second, Now: now})
	if _, err := Verify(token, "secret", VerifyOptions{Now: now.Add(11 * time.Second)}); err != ErrTokenExpired {
		t.Fatalf("err = %v", err)
	}
	if _, err := Verify(token, "secret", VerifyOptions{Now: now.Add(5 * time.Second)}); err != nil {
		t.Fatalf("valid token failed: %v", err)
	}
}

func TestNotBeforeFails(t *testing.T) {
	now := time.Unix(1000, 0)
	token, _ := Sign(Claims{Subject: "u"}, "secret", SignOptions{NotBefore: 100 * time.Second, Now: now, TTL: time.Hour})
	if _, err := Verify(token, "secret", VerifyOptions{Now: now}); err != ErrInvalidToken {
		t.Fatalf("err = %v", err)
	}
	if _, err := Verify(token, "secret", VerifyOptions{Now: now.Add(100 * time.Second)}); err != nil {
		t.Fatalf("valid token failed: %v", err)
	}
}

func TestIssuerAudience(t *testing.T) {
	token, _ := Sign(Claims{Subject: "u"}, "secret", SignOptions{Issuer: "auth", Audience: "harness", TTL: time.Hour})
	if _, err := Verify(token, "secret", VerifyOptions{Issuer: "auth", Audience: "harness"}); err != nil {
		t.Fatalf("valid failed: %v", err)
	}
	if _, err := Verify(token, "secret", VerifyOptions{Issuer: "other"}); err != ErrInvalidToken {
		t.Fatalf("issuer err = %v", err)
	}
	if _, err := Verify(token, "secret", VerifyOptions{Audience: "other"}); err != ErrInvalidToken {
		t.Fatalf("audience err = %v", err)
	}
}

func TestMissingSubjectFails(t *testing.T) {
	token, _ := Sign(Claims{Subject: ""}, "secret", SignOptions{})
	if _, err := Verify(token, "secret", VerifyOptions{}); err != ErrInvalidToken {
		t.Fatalf("err = %v", err)
	}
}

func TestEmptySecretRejected(t *testing.T) {
	if _, err := Sign(Claims{Subject: "u"}, "", SignOptions{}); err == nil {
		t.Fatal("expected error")
	}
	if _, err := Verify("a.b.c", "", VerifyOptions{}); err == nil {
		t.Fatal("expected error")
	}
}

func split(token string) []string {
	var parts []string
	start := 0
	for i := 0; i < len(token); i++ {
		if token[i] == '.' {
			parts = append(parts, token[start:i])
			start = i + 1
		}
	}
	parts = append(parts, token[start:])
	return parts
}

func TestExpZeroRejected(t *testing.T) {
	// exp=0 (Unix epoch, in the past) is expired.
	header := encodeSegment([]byte(`{"alg":"HS256","typ":"JWT"}`))
	payload := `{"sub":"u","iat":1000,"exp":0}`
	signingInput := header + "." + encodeSegment([]byte(payload))
	tok := signingInput + "." + hmacSHA256(signingInput, "secret")
	if _, err := Verify(tok, "secret", VerifyOptions{}); err != ErrTokenExpired {
		t.Fatalf("exp=0 err = %v", err)
	}
}

func TestMissingExpRejected(t *testing.T) {
	header := encodeSegment([]byte(`{"alg":"HS256","typ":"JWT"}`))
	payload := `{"sub":"u","iat":1000}`
	signingInput := header + "." + encodeSegment([]byte(payload))
	tok := signingInput + "." + hmacSHA256(signingInput, "secret")
	if _, err := Verify(tok, "secret", VerifyOptions{}); err != ErrInvalidToken {
		t.Fatalf("missing exp err = %v", err)
	}
}
