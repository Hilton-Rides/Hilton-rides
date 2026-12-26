import { describe, it, expect, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ThemeToggle } from "./theme-toggle";
import { ThemeProvider } from "@/components/providers/theme-provider";

function renderToggle(props: React.ComponentProps<typeof ThemeProvider> = {}) {
  return render(
    <ThemeProvider {...props}>
      <ThemeToggle />
    </ThemeProvider>,
  );
}

describe("ThemeToggle Component", () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.className = "";
  });

  it("should render a single trigger button", () => {
    renderToggle();
    expect(screen.getByRole("button")).toBeTruthy();
  });

  it("should name the current choice, defaulting to System", async () => {
    renderToggle();
    const button = screen.getByRole("button");

    await waitFor(() => {
      expect(button.getAttribute("aria-label")).toBe(
        "Theme: System. Change theme",
      );
    });
  });

  it("should offer Light, Dark and System options", async () => {
    const user = userEvent.setup();
    renderToggle();

    await user.click(screen.getByRole("button"));

    const items = await screen.findAllByRole("menuitemradio");
    expect(items.map((item) => item.textContent)).toEqual([
      "Light",
      "Dark",
      "System",
    ]);
  });

  it("should store the selected preference and update its accessible name", async () => {
    const user = userEvent.setup();
    renderToggle();

    // Hovering loads the Radix menu and swaps it in for the placeholder
    // trigger (it has an id once swapped); a real pointer then presses the
    // new trigger.
    await user.hover(screen.getByRole("button"));
    await waitFor(() => expect(screen.getByRole("button")).toHaveAttribute("id"));
    await user.click(screen.getByRole("button"));
    await user.click(await screen.findByRole("menuitemradio", { name: "Dark" }));

    await waitFor(() => {
      expect(localStorage.getItem("hilton-rides-theme")).toBe("dark");
    });
    // The first press swaps the lightweight placeholder for the Radix trigger,
    // so query the button again instead of reusing the original element.
    await waitFor(() => {
      expect(screen.getByRole("button").getAttribute("aria-label")).toBe(
        "Theme: Dark. Change theme",
      );
    });
    expect(document.documentElement.classList.contains("dark")).toBe(true);
  });

  it("should reflect a stored preference", async () => {
    localStorage.setItem("hilton-rides-theme", "light");
    renderToggle();

    await waitFor(() => {
      expect(screen.getByRole("button").getAttribute("aria-label")).toBe(
        "Theme: Light. Change theme",
      );
    });
  });

  it("should hide the icon from assistive technology", async () => {
    renderToggle();
    const button = screen.getByRole("button");

    await waitFor(() => {
      expect(button.getAttribute("aria-label")).toBeTruthy();
    });
    expect(button.querySelector("svg")?.getAttribute("aria-hidden")).toBe(
      "true",
    );
  });
});
