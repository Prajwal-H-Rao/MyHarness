"use client";

import GoogleIcon from "@mui/icons-material/Google";
import GitHubIcon from "@mui/icons-material/GitHub";
import { Button } from "@prajwalrao/me-wi";
import type { OAuthButtonsProps, OAuthProvider } from "./types/auth";

const providers: {
  name: string;
  value: OAuthProvider;
  icon: typeof GoogleIcon;
}[] = [
  { name: "Google", value: "google", icon: GoogleIcon },
  { name: "GitHub", value: "github", icon: GitHubIcon },
];

export function OAuthButtons({ onUnavailable }: OAuthButtonsProps) {
  return (
    <div className="oauth-buttons">
      {providers.map(({ name, value, icon: Icon }) => (
        <Button
          className={`oauth-button oauth-${value}`}
          key={value}
          onClick={() => onUnavailable(value)}
          size="m"
          type="button"
          variant="outline"
        >
          <Icon aria-hidden="true" />
          Continue with {name}
        </Button>
      ))}
    </div>
  );
}
