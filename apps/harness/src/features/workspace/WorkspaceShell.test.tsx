import { render, screen, within } from "@testing-library/react";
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

    expect(screen.getByRole("main")).toHaveAttribute(
      "data-theme",
      "me-wi-light",
    );
    expect(screen.getByText("Model-agnostic workbench")).toBeInTheDocument();

    await user.click(screen.getByText("Browser"));
    expect(
      screen.getByRole("heading", { name: "Development preview" }),
    ).toBeInTheDocument();

    const themeTooltip = document.querySelector(".theme-toggle-tooltip");
    expect(themeTooltip).toHaveClass("tooltip-bottom");

    await user.click(screen.getByRole("button", { name: "Toggle color theme" }));
    expect(screen.getByRole("main")).toHaveAttribute(
      "data-theme",
      "me-wi-dark",
    );
    expect(themeTooltip).toHaveAttribute("data-tip", "Switch to light mode");
  });

  it("opens the Google Workspace connector surface", async () => {
    const user = userEvent.setup();
    render(<WorkspaceShell />);

    await user.click(screen.getByRole("tab", { name: "Google Workspace" }));

    expect(
      screen.getByRole("heading", { name: "Google Workspace" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Google Workspace UI preview")).toBeInTheDocument();
  });

  it("opens Google Workspace from the activity rail", async () => {
    const user = userEvent.setup();
    render(<WorkspaceShell />);

    await user.click(screen.getByRole("button", { name: "Google Workspace" }));

    expect(
      screen.getByRole("heading", { name: "Google Workspace" }),
    ).toBeInTheDocument();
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

  it("switches between dedicated tablet workspace views", async () => {
    const user = userEvent.setup();
    render(<WorkspaceShell />);

    const navigation = screen.getByRole("navigation", {
      name: "Tablet workspace views",
    });

    await user.click(within(navigation).getByRole("tab", { name: "Files & tools" }));
    expect(document.querySelector(".workspace-grid")).toHaveAttribute(
      "data-tablet-view",
      "tools",
    );

    await user.click(within(navigation).getByRole("tab", { name: "Agents" }));
    expect(document.querySelector(".workspace-grid")).toHaveAttribute(
      "data-tablet-view",
      "agents",
    );
  });
});
