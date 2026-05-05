import { fireEvent, render, screen } from "@testing-library/react";
import DashboardTextSizeControls from "./DashboardTextSizeControls";

describe("DashboardTextSizeControls", () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.removeAttribute("data-dashboard-font-step");
  });

  it("opens and closes the text size panel", () => {
    render(<DashboardTextSizeControls variant="inline" />);

    const trigger = screen.getByRole("button", {
      name: /open text size settings/i,
    });

    expect(
      screen.queryByRole("dialog", {
        name: /text size settings/i,
      }),
    ).not.toBeInTheDocument();

    fireEvent.click(trigger);
    expect(
      screen.getByRole("dialog", {
        name: /text size settings/i,
      }),
    ).toBeVisible();

    fireEvent.keyDown(document, { key: "Escape" });
    expect(
      screen.queryByRole("dialog", {
        name: /text size settings/i,
      }),
    ).not.toBeInTheDocument();
  });

  it("updates and persists selected font step", () => {
    render(<DashboardTextSizeControls variant="inline" />);

    fireEvent.click(
      screen.getByRole("button", {
        name: /open text size settings/i,
      }),
    );

    const range = screen.getByRole("slider");
    fireEvent.change(range, { target: { value: "2" } });

    expect(localStorage.getItem("dashboard_font_step")).toBe("2");
    expect(document.documentElement.getAttribute("data-dashboard-font-step")).toBe(
      "2",
    );
    expect(range).toHaveAttribute("aria-valuetext", "Large size");
  });
});
