package auth

import (
	"errors"
	"testing"
)

func TestHasRole(t *testing.T) {
	if !HasRole([]string{"user", "admin"}, "admin") {
		t.Fatal("admin not found")
	}
	if HasRole([]string{"user"}, "admin") {
		t.Fatal("admin found on user")
	}
}

func TestCan(t *testing.T) {
	if !Can([]string{"user"}, PermWorkspaceRead) {
		t.Fatal("user lacks workspace:read")
	}
	if Can([]string{"user"}, PermAuthAdmin) {
		t.Fatal("user has auth:admin")
	}
	if !Can([]string{"admin"}, "anything:at-all") {
		t.Fatal("admin not superuser")
	}
	if !Can([]string{"user"}, PermLLMCall) {
		t.Fatal("user lacks llm:call")
	}
}

func TestAuthorize(t *testing.T) {
	if err := Authorize([]string{"user"}, Requirement{Role: "user", Permission: PermWorkspaceRead}); err != nil {
		t.Fatalf("valid rejected: %v", err)
	}
	if err := Authorize([]string{"user"}, Requirement{}); err != nil {
		t.Fatalf("empty requirement rejected: %v", err)
	}
	err := Authorize([]string{"user"}, Requirement{Role: "admin"})
	if !errors.Is(err, ErrForbidden) {
		t.Fatalf("err = %v", err)
	}
	err = Authorize([]string{"user"}, Requirement{Permission: PermAuthAdmin})
	if !errors.Is(err, ErrForbidden) {
		t.Fatalf("err = %v", err)
	}
	if err := Authorize([]string{"admin"}, Requirement{Role: "admin", Permission: PermAuthAdmin}); err != nil {
		t.Fatalf("admin rejected: %v", err)
	}
}
