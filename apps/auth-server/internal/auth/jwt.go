// Package auth provides token signing, password hashing, and authorization.
package auth

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"errors"
	"strings"
	"time"
)

// HS256 is the only supported token algorithm.
const HS256 = "HS256"

// ErrInvalidToken means the token is malformed, forged, expired, or mis-scoped.
var ErrInvalidToken = errors.New("invalid token")

// ErrTokenExpired means the token signature is valid but expiry has passed.
var ErrTokenExpired = errors.New("token expired")

// Claims are the verified fields inside a token.
type Claims struct {
	// Subject is the user id.
	Subject string   `json:"sub"`
	Email   string   `json:"email,omitempty"`
	Name    string   `json:"name,omitempty"`
	Roles   []string `json:"roles,omitempty"`
	Issuer  string   `json:"iss,omitempty"`
	// Audience accepts a string or a list of strings on input.
	Audience  json.RawMessage `json:"aud,omitempty"`
	IssuedAt  int64           `json:"iat,omitempty"`
	NotBefore int64           `json:"nbf,omitempty"`
	Expiry    *int64          `json:"exp,omitempty"`
}

// SignOptions configure token creation.
type SignOptions struct {
	// TTL adds an exp claim. Required for a verifiable token.
	TTL time.Duration
	// Issuer sets iss.
	Issuer string
	// Audience sets aud. Empty omits it.
	Audience string
	// NotBefore adds an nbf claim offset from now.
	NotBefore time.Duration
	// Now overrides the clock. Used by tests.
	Now time.Time
}

// VerifyOptions configure token checking.
type VerifyOptions struct {
	// Issuer requires this iss value. Empty skips the check.
	Issuer string
	// Audience requires this aud value. Empty skips the check.
	Audience string
	// Leeway allows clock skew on exp and nbf.
	Leeway time.Duration
	// Now overrides the clock. Used by tests.
	Now time.Time
}

// jwtHeader is the fixed token header.
type jwtHeader struct {
	Alg string `json:"alg"`
	Typ string `json:"typ"`
}

// Sign creates a compact HS256 JWT.
func Sign(claims Claims, secret string, opts SignOptions) (string, error) {
	if secret == "" {
		return "", errors.New("secret must be non-empty")
	}
	now := opts.Now
	if now.IsZero() {
		now = time.Now()
	}

	// Copy so the caller's struct is not mutated.
	out := claims
	if out.IssuedAt == 0 {
		out.IssuedAt = now.Unix()
	}
	if opts.TTL > 0 {
		exp := now.Add(opts.TTL).Unix()
		out.Expiry = &exp
	}
	if opts.NotBefore > 0 {
		out.NotBefore = now.Add(opts.NotBefore).Unix()
	}
	if opts.Issuer != "" {
		out.Issuer = opts.Issuer
	}
	if opts.Audience != "" {
		aud, _ := json.Marshal(opts.Audience)
		out.Audience = aud
	}

	headerJSON, err := json.Marshal(jwtHeader{Alg: HS256, Typ: "JWT"})
	if err != nil {
		return "", err
	}
	payloadJSON, err := json.Marshal(out)
	if err != nil {
		return "", err
	}

	signingInput := encodeSegment(headerJSON) + "." + encodeSegment(payloadJSON)
	signature := hmacSHA256(signingInput, secret)
	return signingInput + "." + signature, nil
}

// Verify checks signature, algorithm, subject, expiry, and optional issuer and audience.
func Verify(token, secret string, opts VerifyOptions) (Claims, error) {
	var claims Claims
	if secret == "" {
		return claims, errors.New("secret must be non-empty")
	}
	if token == "" {
		return claims, ErrInvalidToken
	}

	parts := strings.Split(token, ".")
	if len(parts) != 3 {
		return claims, ErrInvalidToken
	}

	headerJSON, err := base64.RawURLEncoding.DecodeString(parts[0])
	if err != nil {
		return claims, ErrInvalidToken
	}
	var header jwtHeader
	if err := json.Unmarshal(headerJSON, &header); err != nil {
		return claims, ErrInvalidToken
	}
	// Reject alg=none and any algorithm confusion.
	if header.Alg != HS256 {
		return claims, ErrInvalidToken
	}

	signingInput := parts[0] + "." + parts[1]
	expected := hmacSHA256(signingInput, secret)
	provided, err := base64.RawURLEncoding.DecodeString(parts[2])
	if err != nil {
		return claims, ErrInvalidToken
	}
	expectedBytes, _ := base64.RawURLEncoding.DecodeString(expected)
	if !hmac.Equal(provided, expectedBytes) {
		return claims, ErrInvalidToken
	}

	payloadJSON, err := base64.RawURLEncoding.DecodeString(parts[1])
	if err != nil {
		return claims, ErrInvalidToken
	}
	if err := json.Unmarshal(payloadJSON, &claims); err != nil {
		return claims, ErrInvalidToken
	}
	if claims.Subject == "" {
		return Claims{}, ErrInvalidToken
	}

	now := opts.Now
	if now.IsZero() {
		now = time.Now()
	}
	nowUnix := now.Unix()
	leeway := int64(opts.Leeway.Seconds())

	if claims.NotBefore != 0 && nowUnix+leeway < claims.NotBefore {
		return Claims{}, ErrInvalidToken
	}
	if claims.Expiry == nil {
		// Reject missing exp. A token with no expiry is not valid.
		return Claims{}, ErrInvalidToken
	}
	if nowUnix-leeway >= *claims.Expiry {
		return Claims{}, ErrTokenExpired
	}
	if opts.Issuer != "" && claims.Issuer != opts.Issuer {
		return Claims{}, ErrInvalidToken
	}
	if opts.Audience != "" && !audienceContains(claims.Audience, opts.Audience) {
		return Claims{}, ErrInvalidToken
	}

	return claims, nil
}

// encodeSegment base64url-encodes without padding.
func encodeSegment(data []byte) string {
	return base64.RawURLEncoding.EncodeToString(data)
}

// hmacSHA256 returns base64url(HMAC-SHA256(data, secret)).
func hmacSHA256(data, secret string) string {
	mac := hmac.New(sha256.New, []byte(secret))
	mac.Write([]byte(data))
	return encodeSegment(mac.Sum(nil))
}

// audienceContains checks a string or list audience for a value.
func audienceContains(raw json.RawMessage, want string) bool {
	if len(raw) == 0 {
		return false
	}
	var single string
	if err := json.Unmarshal(raw, &single); err == nil {
		return single == want
	}
	var list []string
	if err := json.Unmarshal(raw, &list); err == nil {
		for _, a := range list {
			if a == want {
				return true
			}
		}
	}
	return false
}
