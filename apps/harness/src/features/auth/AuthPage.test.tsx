import { render, screen } from "@testing-library/react";
import { signIn } from "next-auth/react";

jest.mock("next-auth/react", () => ({ signIn: jest.fn(), signOut: jest.fn() }));
import userEvent from "@testing-library/user-event";
import { AuthPage } from "./AuthPage";

describe("AuthPage", () => {
  it("reports credential and OAuth actions as unconfigured", async () => {
    const user = userEvent.setup();
    render(<AuthPage mode="login" />);

    await user.click(screen.getByRole("button", { name: "Continue with Google" }));
    expect(signIn).toHaveBeenCalledWith("google");

    await user.type(screen.getByRole("textbox", { name: "Email" }), "user@example.com");
    await user.type(screen.getByLabelText("Password"), "password123");
    (global.fetch as jest.Mock) = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ accessToken: "a", refreshToken: "r" }),
    });
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    expect(screen.getByRole("status")).toHaveTextContent(/Signed in/);
  });

  it("shows account creation fields and links back to sign-in", () => {
    render(<AuthPage mode="signup" />);

    expect(screen.getByRole("heading", { name: "Create your account" })).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Name" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/login");
  });

  it("keeps provider buttons on the light auth theme", () => {
    render(<AuthPage mode="login" />);

    const page = screen.getByRole("main");
    const googleButton = screen.getByRole("button", { name: "Continue with Google" });
    const githubButton = screen.getByRole("button", { name: "Continue with GitHub" });

    expect(page).toHaveAttribute("data-theme", "me-wi-light");
    expect(googleButton).toHaveClass("oauth-button", "oauth-google");
    expect(githubButton).toHaveClass("oauth-button", "oauth-github");
    expect(
      screen.queryByRole("button", { name: /Switch to .* mode/ }),
    ).not.toBeInTheDocument();
  });
});
