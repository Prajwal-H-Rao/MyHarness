import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { GitHubTreePanel } from "./GitHubTreePanel";

describe("GitHubTreePanel", () => {
  it("shows local and remote branches and lets users select a branch", async () => {
    const user = userEvent.setup();
    render(<GitHubTreePanel />);

    expect(screen.getByText("prajwal/myharness")).toBeInTheDocument();
    const branchSelect = screen.getByRole("combobox", { name: "Select branch" });
    expect(branchSelect).toHaveValue("main");
    expect(screen.getByText("origin/main", { exact: true })).toBeInTheDocument();
    await user.selectOptions(branchSelect, "origin/release");
    expect(branchSelect).toHaveValue("origin/release");
    expect(
      screen.getByText("origin/release", { selector: "strong" }),
    ).toBeInTheDocument();
  });

  it("shows only repository tree navigation beyond branch controls", () => {
    render(<GitHubTreePanel />);

    expect(screen.getByRole("button", { name: /package\.json/i })).toBeDisabled();
    expect(screen.queryByText(/pull requests|issues|actions/i)).not.toBeInTheDocument();
  });
});
