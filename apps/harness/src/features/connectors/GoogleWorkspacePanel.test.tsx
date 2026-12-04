import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { GoogleWorkspacePanel } from "./GoogleWorkspacePanel";

describe("GoogleWorkspacePanel", () => {
  it("stores per-service agent edit preferences only in local UI state", async () => {
    const user = userEvent.setup();
    render(<GoogleWorkspacePanel />);

    const docsToggle = screen.getByRole("switch", {
      name: "Allow agents to edit Google Docs",
    });
    const sheetsToggle = screen.getByRole("switch", {
      name: "Allow agents to edit Google Sheets",
    });

    expect(docsToggle).not.toBeChecked();
    expect(sheetsToggle).not.toBeChecked();
    await user.click(docsToggle);
    await user.click(sheetsToggle);

    expect(docsToggle).toBeChecked();
    expect(sheetsToggle).toBeChecked();
    expect(screen.getByText(/no Google access is granted/i)).toBeInTheDocument();
    expect(screen.queryByRole("textbox", { name: "Document content" })).toBeNull();
    expect(screen.queryByRole("table")).toBeNull();
  });

  it("documents the APIs without exposing a fake connect action", () => {
    render(<GoogleWorkspacePanel />);

    expect(screen.getByText("Google Docs API")).toHaveAttribute(
      "href",
      "https://developers.google.com/workspace/docs/api/how-tos/overview",
    );
    expect(screen.getByText("Google Sheets API")).toHaveAttribute(
      "href",
      "https://developers.google.com/workspace/sheets/api/guides/concepts",
    );
    expect(
      screen.getByRole("button", { name: "Connect Google account" }),
    ).toBeDisabled();
    expect(screen.getByText(/does not request consent/)).toBeInTheDocument();
  });
});
