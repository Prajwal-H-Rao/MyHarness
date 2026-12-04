import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { WorkspaceShell } from "./WorkspaceShell";

jest.mock("@monaco-editor/react", () => ({
  __esModule: true,
  default: () => <div aria-label="Mock editor" />,
}));

jest.mock("@/features/terminal/TerminalPanel", () => ({
  TerminalPanel: () => <div aria-label="Mock terminal" />,
}));

describe("WorkspaceShell", () => {
  it("switches between code and browser views and toggles themes", async () => {
    const user = userEvent.setup();
    render(<WorkspaceShell />);

    await user.click(screen.getByText("Browser"));
    expect(
      screen.getByRole("heading", { name: "Development preview" }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Toggle color theme" }));
    expect(screen.getByRole("main")).toHaveAttribute(
      "data-theme",
      "me-wi-light",
    );
  });

  it("queues a run and labels it as waiting for a runtime", async () => {
    const user = userEvent.setup();
    render(<WorkspaceShell />);

    await user.click(screen.getAllByRole("button", { name: "Start run" })[0]);

    expect(screen.getByText("Run 1 queued")).toBeInTheDocument();
    expect(
      screen.getByText(/Connect a backend runtime to execute agents/),
    ).toBeInTheDocument();
  });
});
