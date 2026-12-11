// Role-based authorization.
package auth

import (
	// errors makes sentinel error values. errors.New creates one.
	"errors"
	// fmt formats error text. %w wraps an error. %s inserts a string.
	"fmt"
)

// SuperuserRole grants every permission. The value is "admin".
const SuperuserRole = "admin"

// DefaultRole is assigned to new accounts. The value is "user".
const DefaultRole = "user"

// Permission names used by DefaultRolePermissions.
const (
	PermWorkspaceRead  = "workspace:read"  // Read workspace data.
	PermWorkspaceWrite = "workspace:write" // Write workspace data.
	PermAgentsRun      = "agents:run"      // Run agents.
	PermLLMCall        = "llm:call"        // Call LLM endpoints.
	PermContextRead    = "context:read"    // Read context connectors.
	PermContextWrite   = "context:write"   // Write context connectors.
	PermUsersRead      = "users:read"      // Read users.
	PermUsersWrite     = "users:write"     // Write users.
	PermAuthAdmin      = "auth:admin"      // Administer auth.
)

// ErrForbidden marks an authorization failure. Callers test errors.Is(err, ErrForbidden).
var ErrForbidden = errors.New("forbidden")

// DefaultRolePermissions maps a role to its permissions.
// map key = role string. value = slice of permission strings.
var DefaultRolePermissions = map[string][]string{
	DefaultRole: {
		PermWorkspaceRead, PermWorkspaceWrite, PermAgentsRun,
		PermLLMCall, PermContextRead, PermContextWrite,
	},
	SuperuserRole: {
		PermWorkspaceRead, PermWorkspaceWrite, PermAgentsRun,
		PermLLMCall, PermContextRead, PermContextWrite,
		PermUsersRead, PermUsersWrite, PermAuthAdmin,
	},
}

// Requirement for Authorize. Empty fields are not checked.
type Requirement struct {
	Role       string // Required role. Empty means no role check.
	Permission string // Required permission. Empty means no permission check.
}

// HasRole reports whether roles contains role.
func HasRole(roles []string, role string) bool {
	for _, r := range roles { // range over slice. _ would skip index. r = one role.
		if r == role { // string equality.
			return true // leave function with value.
		}
	}
	return false // no match.
}

// Can reports whether roles grant permission. Superuser grants all.
func Can(roles []string, permission string) bool {
	if HasRole(roles, SuperuserRole) { // admin short-circuits all permission checks.
		return true
	}
	for _, role := range roles { // check each role.
		for _, p := range DefaultRolePermissions[role] { // range permissions. Missing key = nil slice.
			if p == permission {
				return true
			}
		}
	}
	return false
}

// Authorize returns nil when roles satisfy req. Otherwise returns wrapped ErrForbidden.
func Authorize(roles []string, req Requirement) error {
	if req.Role != "" && !HasRole(roles, req.Role) { // && = both must be true. ! = not.
		return fmt.Errorf("%w: role required: %s", ErrForbidden, req.Role)
	}
	if req.Permission != "" && !Can(roles, req.Permission) {
		return fmt.Errorf("%w: permission required: %s", ErrForbidden, req.Permission)
	}
	return nil // nil error means success in Go.
}
