package users

import (
	"encoding/json"
	"errors"
	"sync"
	"strconv"
	"os"
	"path/filepath"
	"testing"
)

func TestRegisterCreatesUser(t *testing.T) {
	s := NewStore("")
	u, err := s.Register(RegisterInput{Email: "A@Example.com", Password: "password123", Name: "A"})
	if err != nil {
		t.Fatal(err)
	}
	if u.Email != "a@example.com" {
		t.Fatalf("email = %q", u.Email)
	}
	if len(u.Roles) != 1 || u.Roles[0] != "user" {
		t.Fatalf("roles = %v", u.Roles)
	}
	if u.Name != "A" {
		t.Fatalf("name = %q", u.Name)
	}
}

func TestNameDefaultsToEmail(t *testing.T) {
	s := NewStore("")
	u, _ := s.Register(RegisterInput{Email: "a@example.com", Password: "password123"})
	if u.Name != "a@example.com" {
		t.Fatalf("name = %q", u.Name)
	}
}

func TestDuplicateEmailRejected(t *testing.T) {
	s := NewStore("")
	_, _ = s.Register(RegisterInput{Email: "a@example.com", Password: "password123"})
	_, err := s.Register(RegisterInput{Email: "A@example.com", Password: "password123"})
	if !errors.Is(err, ErrUserExists) {
		t.Fatalf("err = %v", err)
	}
}

func TestInvalidInputRejected(t *testing.T) {
	s := NewStore("")
	if _, err := s.Register(RegisterInput{Email: "nope", Password: "password123"}); !errors.Is(err, ErrInvalidInput) {
		t.Fatalf("bad email err = %v", err)
	}
	if _, err := s.Register(RegisterInput{Email: "a@example.com", Password: "short"}); !errors.Is(err, ErrInvalidInput) {
		t.Fatalf("short password err = %v", err)
	}
	if _, err := s.Register(RegisterInput{Email: "", Password: "password123"}); !errors.Is(err, ErrInvalidInput) {
		t.Fatalf("empty email err = %v", err)
	}
}

func TestVerifyCredentials(t *testing.T) {
	s := NewStore("")
	_, _ = s.Register(RegisterInput{Email: "a@example.com", Password: "password123"})
	if _, err := s.VerifyCredentials("a@example.com", "password123"); err != nil {
		t.Fatalf("correct rejected: %v", err)
	}
	if _, err := s.VerifyCredentials("a@example.com", "nope-nope"); !errors.Is(err, ErrInvalidCredentials) {
		t.Fatalf("wrong password err = %v", err)
	}
	if _, err := s.VerifyCredentials("ghost@example.com", "password123"); !errors.Is(err, ErrInvalidCredentials) {
		t.Fatalf("unknown user err = %v", err)
	}
}

func TestPasswordStoredHashed(t *testing.T) {
	s := NewStore("")
	_, _ = s.Register(RegisterInput{Email: "a@example.com", Password: "password123"})
	u, _ := s.FindByEmail("a@example.com")
	if u.PasswordHash == "password123" {
		t.Fatal("password stored in plaintext")
	}
}

func TestPersistenceRoundTrip(t *testing.T) {
	dir := t.TempDir()
	path := filepath.Join(dir, "users.json")

	s := NewStore(path)
	if _, err := s.Register(RegisterInput{Email: "a@example.com", Password: "password123"}); err != nil {
		t.Fatal(err)
	}

	reloaded := NewStore(path)
	if err := reloaded.Load(); err != nil {
		t.Fatal(err)
	}
	if _, err := reloaded.VerifyCredentials("a@example.com", "password123"); err != nil {
		t.Fatalf("reload verify failed: %v", err)
	}

	raw, _ := os.ReadFile(path)
	if len(raw) > 0 && stringContains(string(raw), "password123") {
		t.Fatal("plaintext password on disk")
	}
}

func stringContains(s, sub string) bool {
	for i := 0; i+len(sub) <= len(s); i++ {
		if s[i:i+len(sub)] == sub {
			return true
		}
	}
	return false
}

func TestConcurrentRegisterNoLostUsers(t *testing.T) {
	dir := t.TempDir()
	s := NewStore(filepath.Join(dir, "users.json"))
	const n = 24
	var wg sync.WaitGroup
	errs := make(chan error, n)
	for i := 0; i < n; i++ {
		wg.Add(1)
		go func(i int) {
			defer wg.Done()
			email := "user" + strconv.Itoa(i) + "@example.com"
			_, err := s.Register(RegisterInput{Email: email, Password: "password123"})
			errs <- err
		}(i)
	}
	wg.Wait()
	close(errs)
	for err := range errs {
		if err != nil {
			t.Fatalf("register err: %v", err)
		}
	}
	reloaded := NewStore(filepath.Join(dir, "users.json"))
	if err := reloaded.Load(); err != nil {
		t.Fatal(err)
	}
	list, _ := reloaded.listForTest()
	if len(list) != n {
		t.Fatalf("users on disk = %d, want %d", len(list), n)
	}
}

func (s *Store) listForTest() ([]string, error) {
	var names []string
	// read via FindByEmail pattern; simpler: count file
	data, _ := os.ReadFile(s.filePath)
	var raw []map[string]any
	_ = json.Unmarshal(data, &raw)
	for _, u := range raw {
		if e, ok := u["email"].(string); ok {
			names = append(names, e)
		}
	}
	return names, nil
}
