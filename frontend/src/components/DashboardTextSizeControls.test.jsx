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
      name: /ouvrir le réglage de taille du texte/i,
    });

    expect(
      screen.queryByRole("dialog", {
        name: /taille du texte du tableau de bord/i,
      }),
    ).not.toBeInTheDocument();

    fireEvent.click(trigger);
    expect(
      screen.getByRole("dialog", {
        name: /taille du texte du tableau de bord/i,
      }),
    ).toBeVisible();

    fireEvent.keyDown(document, { key: "Escape" });
    expect(
      screen.queryByRole("dialog", {
        name: /taille du texte du tableau de bord/i,
      }),
    ).not.toBeInTheDocument();
  });

  it("updates and persists selected font step", () => {
    render(<DashboardTextSizeControls variant="inline" />);

    fireEvent.click(
      screen.getByRole("button", {
        name: /ouvrir le réglage de taille du texte/i,
      }),
    );

    const range = screen.getByRole("slider");
    fireEvent.change(range, { target: { value: "2" } });

    expect(localStorage.getItem("dashboard_font_step")).toBe("2");
    expect(document.documentElement.getAttribute("data-dashboard-font-step")).toBe(
      "2",
    );
    expect(range).toHaveAttribute("aria-valuetext", "Grande taille");
  });
});
