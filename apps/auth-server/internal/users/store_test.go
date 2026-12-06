package users

import (
	"encoding/json"
	"errors"
	"os"
	"path/filepath"
	"strconv"
	"sync"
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

func TestLoadLenientRoles(t *testing.T) {
	dir := t.TempDir()
	path := filepath.Join(dir, "users.json")
	// valid hash needed; register then craft a file
	s := NewStore(path)
	_, _ = s.Register(RegisterInput{Email: "base@example.com", Password: "password123"})
	stored, _ := s.FindByEmail("base@example.com")
	hash := stored.PasswordHash

	cases := []string{
		`[{"id":"1","email":"a@x.com","name":"a","createdAt":"2024-01-01T00:00:00Z","passwordHash":"` + hash + `","roles":"admin"}]`,
		`[{"id":"1","email":"a@x.com","name":"a","createdAt":"2024-01-01T00:00:00Z","passwordHash":"` + hash + `","roles":[" Admin ",null,"","admin","superuser",123]}]`,
		`[{"id":"1","email":"a@x.com","name":"a","createdAt":"2024-01-01T00:00:00Z","passwordHash":"` + hash + `","roles":123}]`,
		`[{"id":"1","email":"a@x.com","name":"a","createdAt":"2024-01-01T00:00:00Z","passwordHash":"` + hash + `","roles":[null,""]}]`,
	}
	for _, content := range cases {
		if err := os.WriteFile(path, []byte(content), 0o600); err != nil {
			t.Fatal(err)
		}
		reloaded := NewStore(path)
		if err := reloaded.Load(); err != nil {
			t.Fatalf("Load failed for %s: %v", content, err)
		}
		u, ok := reloaded.FindByID("1")
		if !ok {
			t.Fatalf("user missing for %s", content)
		}
		// no empty or unknown roles
		for _, r := range u.Roles {
			if r == "" || (r != "user" && r != "admin") {
				t.Fatalf("bad role %q in %v", r, u.Roles)
			}
		}
	}
}

func TestLoadDedupEmail(t *testing.T) {
	dir := t.TempDir()
	path := filepath.Join(dir, "users.json")
	s := NewStore(path)
	_, _ = s.Register(RegisterInput{Email: "dup@x.com", Password: "password123"})
	stored, _ := s.FindByEmail("dup@x.com")
	hash := stored.PasswordHash
	content := `[
		{"id":"1","email":"dup@x.com","name":"first","createdAt":"2024-01-01T00:00:00Z","passwordHash":"` + hash + `","roles":["user"]},
		{"id":"2","email":"DUP@x.com","name":"second","createdAt":"2024-01-01T00:00:00Z","passwordHash":"` + hash + `","roles":["admin"]}
	]`
	_ = os.WriteFile(path, []byte(content), 0o600)
	reloaded := NewStore(path)
	if err := reloaded.Load(); err != nil {
		t.Fatal(err)
	}
	u, ok := reloaded.FindByEmail("dup@x.com")
	if !ok {
		t.Fatal("not found")
	}
	if u.ID != "1" || u.Name != "first" {
		t.Fatalf("first not kept: %+v", u)
	}
	if _, ok := reloaded.FindByID("2"); ok {
		t.Fatal("duplicate email id 2 kept")
	}
}

func TestOAuthUnverifiedEmailNotLinked(t *testing.T) {
	s := NewStore("")
	// existing password account
	_, _ = s.Register(RegisterInput{Email: "victim@x.com", Password: "password123"})
	// OAuth with same email but UNVERIFIED
	u, err := s.OAuthLogin("google", "attacker-ext", "victim@x.com", "A", false)
	if err != nil {
		t.Fatal(err)
	}
	if u.Email == "victim@x.com" {
		t.Fatal("unverified email linked/created")
	}
	// existing account not linked
	victim, _ := s.FindByEmail("victim@x.com")
	if victim.OAuthProvider != "" {
		t.Fatal("victim account linked via unverified email")
	}
	// verified email links
	u2, err := s.OAuthLogin("google", "ok-ext", "victim@x.com", "A", true)
	if err != nil {
		t.Fatal(err)
	}
	_ = u2
	victim, _ = s.FindByEmail("victim@x.com")
	if victim.OAuthProvider != "google" {
		t.Fatalf("verified not linked: %+v", victim)
	}
}
