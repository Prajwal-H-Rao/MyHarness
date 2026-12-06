// Package oauth holds OAuth profile types.
//
// OAuth itself is done by next-auth in the Next.js app.
// next-auth registers provider clients and runs provider callbacks.
// On success, next-auth passes a verified profile to this auth server.
// This auth server does NOT implement Google/GitHub OAuth endpoints.
package oauth

// Profile is a normalized OAuth profile passed in by next-auth.
type Profile struct {
	// Provider is "google", "github", etc. From next-auth account.provider.
	Provider string `json:"provider"`
	// ProviderUserID is the provider account id. next-auth account.providerAccountId.
	ProviderUserID string `json:"providerUserId"`
	Email          string `json:"email"`
	Name           string `json:"name"`
	// EmailVerified must be true to link by email. Provider-verified.
	EmailVerified bool `json:"emailVerified"`
}
