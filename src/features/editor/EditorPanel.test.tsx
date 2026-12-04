import { fireEvent, render, screen } from "@testing-library/react";
import { EditorPanel } from "./EditorPanel";

jest.mock("@monaco-editor/react", () => ({
  __esModule: true,
  default: ({
    onChange,
    value,
  }: {
    onChange: (value: string) => void;
    value: string;
  }) => (
    <textarea
      aria-label="Code input"
      onChange={(event) => onChange(event.target.value)}
      value={value}
    />
  ),
}));

describe("EditorPanel", () => {
  it("keeps edits in the editor until the active file changes", () => {
    const file = { language: "typescript" as const, contents: "const before = 1;" };
    const { rerender } = render(
      <EditorPanel activeFile="/src/app/page.tsx" file={file} theme="dark" />,
    );
    const editor = screen.getByRole("textbox", { name: "Code input" });

    fireEvent.change(editor, { target: { value: "const after = 2;" } });
    expect(editor).toHaveValue("const after = 2;");

    rerender(
      <EditorPanel
        activeFile="/src/app/layout.tsx"
        file={{ ...file, contents: "export const metadata = {};" }}
        theme="light"
      />,
    );
    expect(editor).toHaveValue("export const metadata = {};");
  });
});
