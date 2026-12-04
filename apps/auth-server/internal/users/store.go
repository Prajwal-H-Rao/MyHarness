// Package users stores accounts. Registration, credential check, persistence.
package users

import (
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"net/mail"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"time"

	"github.com/Prajwal-H-Rao/MyHarness/apps/auth-server/internal/auth"
)

// Errors returned by Store.
var (
	ErrUserExists         = errors.New("user already exists")
	ErrInvalidInput       = errors.New("invalid input")
	ErrInvalidCredentials = errors.New("invalid credentials")
	ErrUserNotFound       = errors.New("user not found")
)

// User is a stored account. PasswordHash is never exposed.
type User struct {
	ID           string    `json:"id"`
	Email        string    `json:"email"`
	Name         string    `json:"name"`
	Roles        []string  `json:"roles"`
	CreatedAt    time.Time `json:"createdAt"`
	PasswordHash string    `json:"passwordHash"`
}

// PublicUser is a user without secrets. Safe to return to clients.
type PublicUser struct {
	ID        string    `json:"id"`
	Email     string    `json:"email"`
	Name      string    `json:"name"`
	Roles     []string  `json:"roles"`
	CreatedAt time.Time `json:"createdAt"`
}

// Public returns a secret-free copy.
func (u *User) Public() PublicUser {
	return PublicUser{ID: u.ID, Email: u.Email, Name: u.Name, Roles: append([]string{}, u.Roles...), CreatedAt: u.CreatedAt}
}

// RegisterInput is the input for Register.
type RegisterInput struct {
	Email    string
	Password string
	Name     string
	// Roles in input are ignored. Registration cannot self-assign roles.
}

// Store holds users. Safe for concurrent use.
type Store struct {
	mu       sync.RWMutex
	saveMu   sync.Mutex
	users    map[string]*User
	filePath string
}

// NewStore returns a store. Empty filePath means in-memory only.
func NewStore(filePath string) *Store {
	return &Store{users: make(map[string]*User), filePath: filePath}
}

// Load reads users from disk. Missing file starts empty.
func (s *Store) Load() error {
	if s.filePath == "" {
		return nil
	}
	raw, err := os.ReadFile(s.filePath)
	if err != nil {
		if errors.Is(err, os.ErrNotExist) {
			return nil
		}
		return err
	}
	var list []*User
	if err := json.Unmarshal(raw, &list); err != nil {
		return err
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	s.users = make(map[string]*User, len(list))
	for _, u := range list {
		if u == nil { // Skip null entries.
			continue
		}
		u.Email = strings.ToLower(strings.TrimSpace(u.Email))
		if u.ID == "" {
			continue
		}
		if _, err := validateEmail(u.Email); err != nil { // Reject invalid email.
			continue
		}
		if u.PasswordHash == "" { // Reject missing password hash.
			continue
		}
		if len(u.Roles) == 0 {
			u.Roles = []string{auth.DefaultRole}
		}
		if _, exists := s.users[u.ID]; exists {
			continue
		}
		s.users[u.ID] = u
	}
	return nil
}

// Save writes users to disk atomically. No-op for in-memory store.
func (s *Store) Save() error {
	if s.filePath == "" {
		return nil
	}
	// Snapshot under read lock. Release before taking saveMu. Avoid ABBA.
	s.mu.RLock()
	list := make([]*User, 0, len(s.users))
	for _, u := range s.users {
		list = append(list, u)
	}
	s.mu.RUnlock()

	// Serialize saves. Use a unique temp name. Atomic rename.
	s.saveMu.Lock()
	defer s.saveMu.Unlock()
	return s.writeSnapshot(list)
}

// writeSnapshot writes a snapshot atomically. Caller holds saveMu.
func (s *Store) writeSnapshot(list []*User) error {
	data, err := json.MarshalIndent(list, "", "  ")
	if err != nil {
		return err
	}
	if err := os.MkdirAll(filepath.Dir(s.filePath), 0o700); err != nil {
		return err
	}
	tmp := fmt.Sprintf("%s.%d.%s.tmp", s.filePath, os.Getpid(), randomID())
	if err := os.WriteFile(tmp, data, 0o600); err != nil {
		return err
	}
	// Force 0600 even if tmp pre-existed. Best effort.
	_ = os.Chmod(tmp, 0o600)
	if err := os.Rename(tmp, s.filePath); err != nil {
		_ = os.Remove(tmp)
		return err
	}
	_ = os.Chmod(s.filePath, 0o600)
	return nil
}

// Register creates a new account. Rejects duplicate email. Assigns DefaultRole.
func (s *Store) Register(in RegisterInput) (PublicUser, error) {
	email, err := validateEmail(in.Email)
	if err != nil {
		return PublicUser{}, err
	}
	if err := auth.ValidatePassword(in.Password); err != nil {
		return PublicUser{}, fmt.Errorf("%w: %v", ErrInvalidInput, err)
	}
	name := strings.TrimSpace(in.Name)
	if name == "" {
		name = email
	}

	hash, err := auth.HashPassword(in.Password)
	if err != nil {
		return PublicUser{}, err
	}

	s.mu.Lock()
	if s.findByEmailLocked(email) != nil {
		s.mu.Unlock()
		return PublicUser{}, ErrUserExists
	}
	user := &User{
		ID:           randomID(),
		Email:        email,
		Name:         name,
		Roles:        []string{auth.DefaultRole},
		CreatedAt:    time.Now().UTC(),
		PasswordHash: hash,
	}
	s.users[user.ID] = user

	if s.filePath != "" {
		// Persist while holding the lock. Serialize saves.
		s.saveMu.Lock()
		saveErr := s.writeSnapshotLocked()
		s.saveMu.Unlock()
		if saveErr != nil {
			delete(s.users, user.ID) // roll back
			s.mu.Unlock()
			return PublicUser{}, saveErr
		}
	}
	s.mu.Unlock()
	return user.Public(), nil
}

// writeSnapshotLocked snapshots under mu and writes. Caller holds mu + saveMu.
func (s *Store) writeSnapshotLocked() error {
	list := make([]*User, 0, len(s.users))
	for _, u := range s.users {
		list = append(list, u)
	}
	return s.writeSnapshot(list)
}

// VerifyCredentials checks email and password. Unknown email still runs a hash check.
func (s *Store) VerifyCredentials(email, password string) (*User, error) {
	normalized := strings.ToLower(strings.TrimSpace(email))

	s.mu.RLock()
	user := s.findByEmailLocked(normalized)
	s.mu.RUnlock()

	var hash string
	if user != nil {
		hash = user.PasswordHash
	} else {
		hash = dummyHash
	}
	ok := auth.VerifyPassword(password, hash)
	if user == nil || !ok {
		return nil, ErrInvalidCredentials
	}
	return user, nil
}

// FindByID returns a copy of the user.
func (s *Store) FindByID(id string) (*User, bool) {
	s.mu.RLock()
	defer s.mu.RUnlock()
	u, ok := s.users[id]
	if !ok {
		return nil, false
	}
	cp := *u
	cp.Roles = append([]string{}, u.Roles...)
	return &cp, true
}

// FindByEmail returns a copy of the user.
func (s *Store) FindByEmail(email string) (*User, bool) {
	normalized := strings.ToLower(strings.TrimSpace(email))
	s.mu.RLock()
	defer s.mu.RUnlock()
	u := s.findByEmailLocked(normalized)
	if u == nil {
		return nil, false
	}
	cp := *u
	cp.Roles = append([]string{}, u.Roles...)
	return &cp, true
}

func (s *Store) findByEmailLocked(email string) *User {
	for _, u := range s.users {
		if u.Email == email {
			return u
		}
	}
	return nil
}

// validateEmail trims, lowercases, and checks RFC 5322 form.
func validateEmail(email string) (string, error) {
	trimmed := strings.ToLower(strings.TrimSpace(email))
	if trimmed == "" {
		return "", fmt.Errorf("%w: email is required", ErrInvalidInput)
	}
	if len(trimmed) > 254 {
		return "", fmt.Errorf("%w: email too long", ErrInvalidInput)
	}
	addr, err := mail.ParseAddress(trimmed)
	if err != nil || addr.Address != trimmed {
		return "", fmt.Errorf("%w: email is not valid", ErrInvalidInput)
	}
	return trimmed, nil
}

func randomID() string {
	var b [16]byte
	if _, err := rand.Read(b[:]); err != nil {
		// Fall back to time-based. Practically unreachable.
		return fmt.Sprintf("%d", time.Now().UnixNano())
	}
	return hex.EncodeToString(b[:])
}

const dummyHash = "pbkdf2-sha256$600000$AAAAAAAAAAAAAAAAAAAAAA==$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA="
