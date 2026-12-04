import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AuthPage } from "./AuthPage";

describe("AuthPage", () => {
  it("reports credential and OAuth actions as unconfigured", async () => {
    const user = userEvent.setup();
    render(<AuthPage mode="login" />);

    await user.click(screen.getByRole("button", { name: "Continue with Google" }));
    expect(screen.getByRole("status")).toHaveTextContent(
      /Google OAuth is not configured.*No authorization was attempted/,
    );

    await user.type(screen.getByRole("textbox", { name: "Email" }), "user@example.com");
    await user.type(screen.getByLabelText("Password"), "password123");
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    expect(screen.getByRole("status")).toHaveTextContent(
      /Sign-in is not connected.*No session was started/,
    );
  });

  it("shows account creation fields and links back to sign-in", () => {
    render(<AuthPage mode="signup" />);

    expect(screen.getByRole("heading", { name: "Create your account" })).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Name" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/login");
  });

  it("switches the provider button theme between dark and light modes", async () => {
    const user = userEvent.setup();
    render(<AuthPage mode="login" />);

    const page = screen.getByRole("main");
    const googleButton = screen.getByRole("button", { name: "Continue with Google" });
    const githubButton = screen.getByRole("button", { name: "Continue with GitHub" });

    expect(page).toHaveAttribute("data-theme", "me-wi-light");
    expect(googleButton).toHaveClass("oauth-button", "oauth-google");
    expect(githubButton).toHaveClass("oauth-button", "oauth-github");
    await user.click(screen.getByRole("button", { name: "Switch to dark mode" }));
    expect(page).toHaveAttribute("data-theme", "me-wi-dark");
    expect(googleButton).toHaveClass("oauth-google");
    expect(githubButton).toHaveClass("oauth-github");
  });
});
