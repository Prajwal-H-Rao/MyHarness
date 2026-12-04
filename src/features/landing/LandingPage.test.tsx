import { render, screen, within } from "@testing-library/react";
import { LandingPage } from "./LandingPage";

describe("LandingPage", () => {
  it("leads to both auth pages and preserves the workspace preview route", () => {
    render(<LandingPage />);

    expect(screen.getByRole("main")).toHaveAttribute("data-theme", "me-wi-light");
    expect(screen.getByRole("heading", { name: /Give agents the task/ })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Create an account" })).toHaveAttribute(
      "href",
      "/signup",
    );
    const navigation = screen.getByRole("navigation", { name: "Main navigation" });
    expect(within(navigation).getByRole("link", { name: "Sign in" })).toHaveAttribute(
      "href",
      "/login",
    );
    expect(screen.getByRole("link", { name: "Workspace" })).toHaveAttribute(
      "href",
      "/workspace",
    );
  });
});
