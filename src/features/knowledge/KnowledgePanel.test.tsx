import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { KnowledgePanel } from "./KnowledgePanel";

describe("KnowledgePanel", () => {
  it("lists selected documents without claiming an upload completed", () => {
    render(
      <KnowledgePanel
        onRecordingChange={jest.fn()}
        recordingEnabled={false}
      />,
    );
    const document = new File(["notes"], "career-notes.txt", {
      type: "text/plain",
    });

    fireEvent.change(screen.getByLabelText("Upload reference documents"), {
      target: { files: [document] },
    });

    expect(screen.getByText("career-notes.txt")).toBeInTheDocument();
    expect(screen.getByText(/no upload service is connected/)).toBeInTheDocument();
  });

  it("saves vector settings locally and exposes the recording preference", async () => {
    const user = userEvent.setup();
    const onRecordingChange = jest.fn();
    render(
      <KnowledgePanel
        onRecordingChange={onRecordingChange}
        recordingEnabled={false}
      />,
    );

    await user.type(
      screen.getByRole("textbox", { name: "Vector database endpoint" }),
      "https://vector.example",
    );
    await user.click(screen.getByRole("button", { name: "Save connector settings" }));
    expect(screen.getByText(/No database connection was made/)).toBeInTheDocument();

    await user.click(screen.getByRole("checkbox", { name: "Behavior recording" }));
    expect(onRecordingChange).toHaveBeenCalledWith(true);
  });
});
