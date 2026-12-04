import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MockWorkspaceGate } from "./MockWorkspaceGate";

jest.mock("@/features/workspace/WorkspaceShell", () => ({
  WorkspaceShell: () => <div data-testid="workspace-shell" />,
}));

describe("MockWorkspaceGate", () => {
  beforeEach(() => {
    window.sessionStorage.clear();
  });

  it("requires a temporary browser-session action before showing the workspace", async () => {
    const user = userEvent.setup();
    render(<MockWorkspaceGate />);

    await screen.findByRole("heading", { name: "Workspace preview" });
    expect(screen.queryByTestId("workspace-shell")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Enter mock workspace" }));

    expect(screen.getByTestId("workspace-shell")).toBeInTheDocument();
    expect(window.sessionStorage.getItem("harness-mock-workspace-access")).toBe(
      "granted",
    );
  });

  it("restores the mock access state within the same tab session", async () => {
    window.sessionStorage.setItem("harness-mock-workspace-access", "granted");
    render(<MockWorkspaceGate />);

    expect(await screen.findByTestId("workspace-shell")).toBeInTheDocument();
  });
});
