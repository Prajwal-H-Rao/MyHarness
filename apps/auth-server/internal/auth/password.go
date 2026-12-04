package auth

import (
	"crypto/pbkdf2"
	"crypto/rand"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/base64"
	"fmt"
	"strconv"
	"strings"
)

// Password hashing with PBKDF2-SHA256. Go standard library only.

const (
	// PBKDF2 iteration count. High enough to slow offline attacks.
	pbkdf2Iterations = 600_000
	// saltLength is the random salt size in bytes.
	saltLength = 16
	// keyLength is the derived key size in bytes.
	keyLength = 32
	// MinPasswordLength is the shortest accepted password.
	MinPasswordLength = 8
	// MaxPasswordLength guards against abuse.
	MaxPasswordLength = 1024
	// hashFormat is the stored-hash prefix.
	hashFormat = "pbkdf2-sha256"
)

// HashPassword returns an encoded string safe to store.
// Format: pbkdf2-sha256$iter$saltB64$hashB64.
func HashPassword(password string) (string, error) {
	if password == "" {
		return "", fmt.Errorf("password must be non-empty")
	}
	salt := make([]byte, saltLength)
	if _, err := rand.Read(salt); err != nil {
		return "", err
	}
	derived, err := pbkdf2.Key(sha256.New, password, salt, pbkdf2Iterations, keyLength)
	if err != nil {
		return "", err
	}
	return strings.Join([]string{
		hashFormat,
		strconv.Itoa(pbkdf2Iterations),
		base64.StdEncoding.EncodeToString(salt),
		base64.StdEncoding.EncodeToString(derived),
	}, "$"), nil
}

// VerifyPassword checks a password against an encoded hash.
// Returns false on any mismatch or malformed input.
func VerifyPassword(password, encoded string) bool {
	parts := strings.Split(encoded, "$")
	if len(parts) != 4 || parts[0] != hashFormat {
		return false
	}
	iterations, err := strconv.Atoi(parts[1])
	if err != nil || iterations <= 0 {
		return false
	}
	salt, err := base64.StdEncoding.DecodeString(parts[2])
	if err != nil {
		return false
	}
	expected, err := base64.StdEncoding.DecodeString(parts[3])
	if err != nil || len(expected) == 0 || len(salt) == 0 {
		return false
	}

	derived, err := pbkdf2.Key(sha256.New, password, salt, iterations, len(expected))
	if err != nil {
		return false
	}
	if len(derived) != len(expected) {
		return false
	}
	return subtle.ConstantTimeCompare(derived, expected) == 1
}

// ValidatePassword checks length bounds. Returns an error message or "".
func ValidatePassword(password string) error {
	if password == "" {
		return fmt.Errorf("password is required")
	}
	if len(password) < MinPasswordLength {
		return fmt.Errorf("password must be at least %d characters", MinPasswordLength)
	}
	if len(password) > MaxPasswordLength {
		return fmt.Errorf("password must be at most %d characters", MaxPasswordLength)
	}
	return nil
}
