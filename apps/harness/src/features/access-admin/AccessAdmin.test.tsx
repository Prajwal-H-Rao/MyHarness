import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AccessAdmin } from "./AccessAdmin";

// jsdom has no Response. Use a minimal shape the component reads.
const json = (body: unknown, status = 200) =>
  Promise.resolve({ ok: status >= 200 && status < 300, status, json: async () => body });

describe("AccessAdmin", () => {
  beforeEach(() => {
    global.fetch = jest.fn((input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith("/admin/users")) {
        return json({ users: [{ id: "u1", email: "a@example.com", name: "A", roles: ["user"], disabled: false }] });
      }
      if (url.endsWith("/admin/roles")) {
        return json({ roles: [{ name: "user", description: "Default", isSystem: true, permissions: ["workspace:read"] }] });
      }
      if (url.endsWith("/admin/permissions")) {
        return json({ permissions: [{ key: "workspace:read", description: "Read" }] });
      }
      return json({}, 200);
    }) as jest.Mock;
  });

  it("renders users and roles from the admin API", async () => {
    render(<AccessAdmin />);
    expect(await screen.findByText("a@example.com")).toBeInTheDocument();
    expect(screen.getAllByText("user").length).toBeGreaterThan(0);
    expect(screen.getByRole("heading", { name: "Create role" })).toBeInTheDocument();
  });

  it("shows an error when the admin API fails", async () => {
    (global.fetch as jest.Mock).mockImplementation(() =>
      json({ error: { message: "forbidden" } }, 403),
    );
    render(<AccessAdmin />);
    expect(await screen.findByRole("alert")).toHaveTextContent("forbidden");
  });

  it("edits role grants", async () => {
    const user = userEvent.setup();
    render(<AccessAdmin />);
    await user.click(await screen.findByRole("button", { name: "Edit grants" }));
    expect(screen.getByRole("heading", { name: "Permissions for user" })).toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: "workspace:read" })).toBeChecked();
  });
});
