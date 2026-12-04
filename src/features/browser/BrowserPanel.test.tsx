import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { BrowserPanel } from "./BrowserPanel";

describe("BrowserPanel", () => {
  it("offers development, task, and job application modes", async () => {
    const user = userEvent.setup();
    render(<BrowserPanel />);

    await user.click(screen.getByText("Job applications"));
    expect(screen.getByRole("heading", { name: "Job application workspace" }))
      .toBeInTheDocument();
  });

  it("records an address request without opening an external page", async () => {
    const user = userEvent.setup();
    render(<BrowserPanel />);

    fireEvent.change(screen.getByRole("textbox", { name: "Browser address" }), {
      target: { value: "https://jobs.example/role" },
    });
    await user.click(screen.getByRole("button", { name: "Open browser address" }));

    expect(screen.getByText("https://jobs.example/role")).toBeInTheDocument();
    expect(
      screen.getByText(/does not load or submit web pages/),
    ).toBeInTheDocument();
  });
});
