// OAuth profile passed in by next-auth.
// Provider OAuth itself is done by next-auth. The backend only links accounts.

/** A normalized OAuth profile. */
export interface OAuthProfile {
  /** "google", "github", etc. */
  provider: string;
  /** Provider account id. next-auth account.providerAccountId. */
  providerUserId: string;
  email: string;
  name: string;
  /** True only when the provider verified the email. */
  emailVerified: boolean;
}
