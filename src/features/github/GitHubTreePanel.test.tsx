import { render, screen } from "@testing-library/react";
import { GitHubTreePanel } from "./GitHubTreePanel";

describe("GitHubTreePanel", () => {
  it("shows a repository tree without issue, pull request, or action sections", () => {
    render(<GitHubTreePanel />);

    expect(screen.getByText("prajwal/myharness")).toBeInTheDocument();
    expect(screen.getByText("main")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /package\.json/i })).toBeDisabled();
    expect(screen.queryByText(/pull requests|issues|actions/i)).not.toBeInTheDocument();
  });
});
