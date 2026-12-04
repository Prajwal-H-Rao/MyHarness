import { fireEvent, render, screen } from "@testing-library/react";
import { projectTree } from "./data/tree";
import { FileTree } from "./FileTree";

describe("FileTree", () => {
  it("selects files and expands or collapses folders", () => {
    const onSelect = jest.fn();
    render(
      <FileTree
        activeFile="/src/app/page.tsx"
        nodes={projectTree}
        onSelect={onSelect}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /page\.tsx/i }));
    expect(onSelect).toHaveBeenCalledWith("/src/app/page.tsx");

    const srcFolder = screen.getByRole("button", { name: /^.*src$/i });
    fireEvent.click(srcFolder);
    expect(srcFolder).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("button", { name: /page\.tsx/i })).not.toBeInTheDocument();
  });

  it("renders a read-only tree when selection is not provided", () => {
    render(<FileTree nodes={projectTree} />);

    expect(screen.getByRole("button", { name: /package\.json/i })).toBeDisabled();
  });
});
