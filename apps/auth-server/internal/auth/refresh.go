package auth

import (
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"sync"
	"time"
)

// ErrInvalidRefresh means the refresh token is unknown, expired, or revoked.
var ErrInvalidRefresh = errors.New("invalid refresh token")

// RefreshTokenLength is random bytes in a refresh token.
const RefreshTokenLength = 32

// RefreshRecord tracks one issued refresh token.
type RefreshRecord struct {
	// TokenHash is sha256(token). The raw token is not stored.
	TokenHash string
	UserID    string
	FamilyID  string
	IssuedAt  time.Time
	ExpiresAt time.Time
	Revoked   bool
}

// RefreshStore holds refresh tokens. In-memory. Safe for concurrent use.
type RefreshStore struct {
	mu      sync.RWMutex
	records map[string]*RefreshRecord // key: TokenHash
}

// NewRefreshStore returns an empty store.
func NewRefreshStore() *RefreshStore {
	return &RefreshStore{records: make(map[string]*RefreshRecord)}
}

// hashToken returns sha256 hex of a raw token.
func hashToken(token string) string {
	sum := sha256.Sum256([]byte(token))
	return hex.EncodeToString(sum[:])
}

func randomToken() (string, error) {
	b := make([]byte, RefreshTokenLength)
	if _, err := rand.Read(b); err != nil {
		return "", err
	}
	return hex.EncodeToString(b), nil
}

// randomFamilyID returns a random family id.
func randomFamilyID() (string, error) { return randomToken() }

// Issue creates a refresh token. Returns raw token. Stores only hash.
func (s *RefreshStore) Issue(userID string, ttl time.Duration, familyID string) (string, error) {
	token, err := randomToken()
	if err != nil {
		return "", err
	}
	if familyID == "" {
		familyID, err = randomFamilyID()
		if err != nil {
			return "", err
		}
	}
	rec := &RefreshRecord{
		TokenHash: hashToken(token),
		UserID:    userID,
		FamilyID:  familyID,
		IssuedAt:  time.Now(),
		ExpiresAt: time.Now().Add(ttl),
	}
	s.mu.Lock()
	s.records[rec.TokenHash] = rec
	s.mu.Unlock()
	return token, nil
}

// Rotate verifies a refresh token. Revokes it. Issues a new one. Reuse revokes family.
// Returns userID and new raw token.
func (s *RefreshStore) Rotate(token string, ttl time.Duration) (string, string, error) {
	key := hashToken(token)
	now := time.Now()

	s.mu.Lock()
	defer s.mu.Unlock()

	rec, ok := s.records[key]
	if !ok {
		return "", "", ErrInvalidRefresh
	}
	if rec.Revoked {
		// Reuse of a revoked token. Revoke whole family.
		s.revokeFamilyLocked(rec.FamilyID)
		return "", "", ErrInvalidRefresh
	}
	if now.After(rec.ExpiresAt) {
		rec.Revoked = true
		return "", "", ErrInvalidRefresh
	}

	rec.Revoked = true
	newToken, err := randomToken()
	if err != nil {
		return "", "", err
	}
	s.records[hashToken(newToken)] = &RefreshRecord{
		TokenHash: hashToken(newToken),
		UserID:    rec.UserID,
		FamilyID:  rec.FamilyID,
		IssuedAt:  now,
		ExpiresAt: now.Add(ttl),
	}
	return rec.UserID, newToken, nil
}

// Revoke revokes one refresh token.
func (s *RefreshStore) Revoke(token string) {
	key := hashToken(token)
	s.mu.Lock()
	if rec, ok := s.records[key]; ok {
		rec.Revoked = true
	}
	s.mu.Unlock()
}

// RevokeFamily revokes all tokens in a family.
func (s *RefreshStore) RevokeFamily(familyID string) {
	s.mu.Lock()
	s.revokeFamilyLocked(familyID)
	s.mu.Unlock()
}

func (s *RefreshStore) revokeFamilyLocked(familyID string) {
	for _, rec := range s.records {
		if rec.FamilyID == familyID {
			rec.Revoked = true
		}
	}
}

// RevokeAllForUser revokes every token for a user. Logout all sessions.
func (s *RefreshStore) RevokeAllForUser(userID string) {
	s.mu.Lock()
	for _, rec := range s.records {
		if rec.UserID == userID {
			rec.Revoked = true
		}
	}
	s.mu.Unlock()
}

// ActiveForUser counts non-revoked, unexpired tokens for a user. Tests.
func (s *RefreshStore) ActiveForUser(userID string) int {
	s.mu.RLock()
	defer s.mu.RUnlock()
	n := 0
	now := time.Now()
	for _, rec := range s.records {
		if rec.UserID == userID && !rec.Revoked && now.Before(rec.ExpiresAt) {
			n++
		}
	}
	return n
}
