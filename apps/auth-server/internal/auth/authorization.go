package auth

import (
	"errors"
	"fmt"
)

// Role-based authorization.

// SuperuserRole grants every permission.
const SuperuserRole = "admin"

// DefaultRole is assigned to new accounts.
const DefaultRole = "user"

// Permission names used by DefaultRolePermissions.
const (
	PermWorkspaceRead  = "workspace:read"
	PermWorkspaceWrite = "workspace:write"
	PermAgentsRun      = "agents:run"
	PermLLMCall        = "llm:call"
	PermContextRead    = "context:read"
	PermContextWrite   = "context:write"
	PermUsersRead      = "users:read"
	PermUsersWrite     = "users:write"
	PermAuthAdmin      = "auth:admin"
)

// ErrForbidden marks an authorization failure.
var ErrForbidden = errors.New("forbidden")

// DefaultRolePermissions maps a role to its permissions.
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
	Role       string
	Permission string
}

// HasRole reports whether roles contains role.
func HasRole(roles []string, role string) bool {
	for _, r := range roles {
		if r == role {
			return true
		}
	}
	return false
}

// Can reports whether roles grant permission. Superuser grants all.
func Can(roles []string, permission string) bool {
	if HasRole(roles, SuperuserRole) {
		return true
	}
	for _, role := range roles {
		for _, p := range DefaultRolePermissions[role] {
			if p == permission {
				return true
			}
		}
	}
	return false
}

// Authorize returns nil when roles satisfy req.
func Authorize(roles []string, req Requirement) error {
	if req.Role != "" && !HasRole(roles, req.Role) {
		return fmt.Errorf("%w: role required: %s", ErrForbidden, req.Role)
	}
	if req.Permission != "" && !Can(roles, req.Permission) {
		return fmt.Errorf("%w: permission required: %s", ErrForbidden, req.Permission)
	}
	return nil
}
