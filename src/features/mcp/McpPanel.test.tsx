import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { McpPanel } from "./McpPanel";

describe("McpPanel", () => {
  it("saves endpoint details locally without marking a server connected", async () => {
    const user = userEvent.setup();
    render(<McpPanel />);

    await user.type(screen.getByRole("textbox", { name: "MCP server name" }), "Docs");
    await user.type(
      screen.getByRole("textbox", { name: "MCP server endpoint" }),
      "https://mcp.example/server",
    );
    await user.click(screen.getByRole("button", { name: "Save server" }));

    expect(screen.getByText("Docs")).toBeInTheDocument();
    expect(screen.getByText("Not connected")).toBeInTheDocument();
    expect(screen.getByText(/No connection or tool call is made/)).toBeInTheDocument();
  });
});
