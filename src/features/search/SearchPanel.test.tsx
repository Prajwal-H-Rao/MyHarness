import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { projectFiles } from "@/features/workspace/data/project-files";
import { SearchPanel } from "./SearchPanel";

describe("SearchPanel", () => {
  it("switches between file and code search and opens a result", async () => {
    const user = userEvent.setup();
    const onSelectFile = jest.fn();
    render(<SearchPanel files={projectFiles} onSelectFile={onSelectFile} />);

    await user.type(screen.getByRole("searchbox", { name: "Search files" }), "agentpanel");
    expect(screen.getByRole("button", { name: /AgentPanel\.tsx/ })).toBeInTheDocument();

    await user.click(screen.getByText("Code"));
    const codeSearch = screen.getByRole("searchbox", { name: "Search code" });
    fireEvent.change(codeSearch, { target: { value: "WorkspaceShell" } });
    await user.click(
      screen.getAllByRole("button", { name: /page\.tsx.*WorkspaceShell/ })[0],
    );

    expect(onSelectFile).toHaveBeenCalledWith("/src/app/page.tsx");
  });

  it("communicates empty results", async () => {
    const user = userEvent.setup();
    render(<SearchPanel files={projectFiles} onSelectFile={jest.fn()} />);

    await user.type(screen.getByRole("searchbox", { name: "Search files" }), "missing");
    expect(screen.getByText("No matches found. Try another term.")).toBeInTheDocument();
  });
});
