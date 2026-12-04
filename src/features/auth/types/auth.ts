export type AuthMode = "login" | "signup";
export type OAuthProvider = "google" | "github";
export type AuthTheme = "dark" | "light";

export interface AuthPageProps {
  mode: AuthMode;
}

export interface OAuthButtonsProps {
  onUnavailable: (provider: OAuthProvider) => void;
}
