package auth

import "testing"

func TestHashVerifyPassword(t *testing.T) {
	hash, err := HashPassword("correct horse battery staple")
	if err != nil {
		t.Fatal(err)
	}
	if !VerifyPassword("correct horse battery staple", hash) {
		t.Fatal("correct password rejected")
	}
	if VerifyPassword("wrong", hash) {
		t.Fatal("wrong password accepted")
	}
}

func TestHashIsSalted(t *testing.T) {
	a, _ := HashPassword("same-password")
	b, _ := HashPassword("same-password")
	if a == b {
		t.Fatal("hash not salted")
	}
	if !VerifyPassword("same-password", a) || !VerifyPassword("same-password", b) {
		t.Fatal("salted verify failed")
	}
}

func TestHashDoesNotContainPassword(t *testing.T) {
	hash, _ := HashPassword("secret-value-123")
	if contains(hash, "secret-value-123") {
		t.Fatal("hash contains password")
	}
}

func TestMalformedHashRejected(t *testing.T) {
	if VerifyPassword("x", "not-a-hash") {
		t.Fatal("malformed accepted")
	}
	if VerifyPassword("x", "") {
		t.Fatal("empty accepted")
	}
	if VerifyPassword("x", "pbkdf2-sha256$bad$x$y") {
		t.Fatal("bad iter accepted")
	}
	if VerifyPassword("x", "bcrypt$1$2$3") {
		t.Fatal("other format accepted")
	}
}

func TestValidatePasswordLength(t *testing.T) {
	if err := ValidatePassword("short"); err == nil {
		t.Fatal("short accepted")
	}
	if err := ValidatePassword(""); err == nil {
		t.Fatal("empty accepted")
	}
	if err := ValidatePassword("long-enough-password"); err != nil {
		t.Fatalf("valid rejected: %v", err)
	}
	long := make([]byte, MaxPasswordLength+1)
	for i := range long {
		long[i] = 'a'
	}
	if err := ValidatePassword(string(long)); err == nil {
		t.Fatal("overlong accepted")
	}
}

func contains(s, sub string) bool {
	for i := 0; i+len(sub) <= len(s); i++ {
		if s[i:i+len(sub)] == sub {
			return true
		}
	}
	return false
}
