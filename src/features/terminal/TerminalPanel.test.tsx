import { render, screen } from "@testing-library/react";
import { TerminalPanel } from "./TerminalPanel";

jest.mock("@xterm/addon-fit", () => ({
  FitAddon: jest.fn().mockImplementation(() => ({ fit: jest.fn() })),
}));

jest.mock("@xterm/xterm", () => ({
  Terminal: jest.fn().mockImplementation(() => ({
    dispose: jest.fn(),
    loadAddon: jest.fn(),
    open: jest.fn(),
    write: jest.fn(),
  })),
}));

describe("TerminalPanel", () => {
  it("initializes xterm and disposes it when the panel unmounts", () => {
    const { unmount } = render(<TerminalPanel />);
    const Terminal = jest.requireMock("@xterm/xterm").Terminal as jest.Mock;
    const terminal = Terminal.mock.results[0].value as {
      dispose: jest.Mock;
      open: jest.Mock;
      write: jest.Mock;
    };

    expect(screen.getByLabelText("Terminal output")).toBeInTheDocument();
    expect(terminal.open).toHaveBeenCalledTimes(1);
    expect(terminal.write).toHaveBeenCalled();

    unmount();
    expect(terminal.dispose).toHaveBeenCalledTimes(1);
  });
});
