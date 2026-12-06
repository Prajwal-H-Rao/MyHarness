package users

import (
	"errors"
	"strings"
	"time"

	"github.com/Prajwal-H-Rao/MyHarness/apps/auth-server/internal/auth"
)

// ErrOAuthProfile means the OAuth profile is incomplete.
var ErrOAuthProfile = errors.New("oauth profile incomplete")

// OAuthLogin finds or creates a user for an OAuth profile. Account linking.
// provider + providerUserID identify the account. Email links to an existing user.
// Returns a copy. Safe for concurrent use.
func (s *Store) OAuthLogin(provider, providerUserID, email, name string, emailVerified bool) (*User, error) {
	if provider == "" || providerUserID == "" {
		return nil, ErrOAuthProfile
	}
	email = strings.ToLower(strings.TrimSpace(email))
	if email != "" {
		if _, err := validateEmail(email); err != nil {
			email = "" // Optional for OAuth. Drop invalid.
		}
	}
	// Only use a verified email. Never link by an unverified email.
	if !emailVerified {
		email = ""
	}
	name = strings.TrimSpace(name)
	if name == "" {
		if email != "" {
			name = email
		} else {
			name = providerUserID
		}
	}

	s.mu.Lock()
	defer s.mu.Unlock()

	// Existing OAuth account.
	for _, u := range s.users {
		if u.OAuthProvider == provider && u.OAuthID == providerUserID {
			return cloneUser(u), nil
		}
	}

	// Link to an existing account by email.
	if email != "" {
		if u := s.findByEmailLocked(email); u != nil {
			if u.OAuthProvider == "" {
				u.OAuthProvider = provider
				u.OAuthID = providerUserID
				_ = s.persistLocked()
			}
			return cloneUser(u), nil
		}
	}

	// Create a new OAuth-only account. No password.
	user := &User{
		ID:            randomID(),
		Email:         email,
		Name:          name,
		Roles:         []string{auth.DefaultRole},
		CreatedAt:     time.Now().UTC(),
		OAuthProvider: provider,
		OAuthID:       providerUserID,
	}
	s.users[user.ID] = user
	if err := s.persistLocked(); err != nil {
		delete(s.users, user.ID)
		return nil, err
	}
	return cloneUser(user), nil
}

// persistLocked writes store. Caller holds mu.
func (s *Store) persistLocked() error {
	if s.filePath == "" {
		return nil
	}
	s.saveMu.Lock()
	defer s.saveMu.Unlock()
	return s.writeSnapshotLocked()
}

func cloneUser(u *User) *User {
	cp := *u
	cp.Roles = append([]string{}, u.Roles...)
	return &cp
}
