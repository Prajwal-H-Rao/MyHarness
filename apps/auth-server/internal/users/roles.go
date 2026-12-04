package users

import (
	"encoding/json"
	"strings"
	"time"

	"github.com/Prajwal-H-Rao/MyHarness/apps/auth-server/internal/auth"
)

// knownRole reports whether role grants anything. Unknown roles are dropped.
func knownRole(role string) bool {
	_, ok := auth.DefaultRolePermissions[role]
	return ok
}

// parseRoles leniently parses a roles JSON value.
// Accepts array or single string. Trims. Lowercases. Drops empty + unknown.
func parseRoles(raw json.RawMessage) []string {
	var out []string
	add := func(s string) {
		s = strings.ToLower(strings.TrimSpace(s))
		if s == "" || !knownRole(s) {
			return
		}
		for _, existing := range out {
			if existing == s {
				return
			}
		}
		out = append(out, s)
	}

	if len(raw) == 0 {
		return nil
	}
	// Single string.
	var single string
	if err := json.Unmarshal(raw, &single); err == nil {
		add(single)
		return out
	}
	// Array. Skip non-string + null elements. Do not fail.
	var elements []json.RawMessage
	if err := json.Unmarshal(raw, &elements); err == nil {
		for _, el := range elements {
			var s string
			if err := json.Unmarshal(el, &s); err == nil {
				add(s)
			}
		}
	}
	return out
}

// UnmarshalJSON parses a user. Lenient `roles`. Strict other fields.
func (u *User) UnmarshalJSON(data []byte) error {
	var raw struct {
		ID           string          `json:"id"`
		Email        string          `json:"email"`
		Name         string          `json:"name"`
		CreatedAt    time.Time       `json:"createdAt"`
		PasswordHash string          `json:"passwordHash"`
		Roles        json.RawMessage `json:"roles"`
	}
	if err := json.Unmarshal(data, &raw); err != nil {
		return err
	}
	u.ID = raw.ID
	u.Email = raw.Email
	u.Name = raw.Name
	u.CreatedAt = raw.CreatedAt
	u.PasswordHash = raw.PasswordHash
	u.Roles = parseRoles(raw.Roles)
	return nil
}
