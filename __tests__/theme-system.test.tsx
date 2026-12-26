import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ThemeProvider } from "@/components/providers/theme-provider";
import { ThemeToggle } from "@/components/shared/theme-toggle";

describe("Theme System - System Default", () => {
  beforeEach(() => {
    // Clear localStorage before each test
    localStorage.clear();
  });

  afterEach(() => {
    // Clean up after each test
    localStorage.clear();
  });

  it("should follow the OS colour scheme by default", async () => {
    // The vitest matchMedia mock reports no match for prefers-color-scheme: dark
    // so the system preference resolves to light.
    render(
      <ThemeProvider>
        <div data-testid="test-content">Test Content</div>
      </ThemeProvider>,
    );

    await waitFor(() => {
      expect(document.documentElement.classList.contains("light")).toBe(true);
    });
    expect(document.documentElement.classList.contains("dark")).toBe(false);
  });

  it("should apply a stored dark preference", async () => {
    localStorage.setItem("hilton-rides-theme", "dark");

    render(
      <ThemeProvider>
        <div data-testid="test-content">Test Content</div>
      </ThemeProvider>,
    );

    await waitFor(() => {
      expect(document.documentElement.classList.contains("dark")).toBe(true);
    });
  });

  it("should allow choosing Dark and Light from the theme toggle", async () => {
    const user = userEvent.setup();

    // Default provider config: follows the OS (light in the test environment).
    render(
      <ThemeProvider>
        <ThemeToggle />
      </ThemeProvider>,
    );

    await user.click(screen.getByRole("button"));
    await user.click(await screen.findByRole("menuitemradio", { name: "Dark" }));

    await waitFor(() => {
      expect(document.documentElement.classList.contains("dark")).toBe(true);
    });
    expect(localStorage.getItem("hilton-rides-theme")).toBe("dark");

    await user.click(screen.getByRole("button"));
    await user.click(
      await screen.findByRole("menuitemradio", { name: "Light" }),
    );

    await waitFor(() => {
      expect(document.documentElement.classList.contains("light")).toBe(true);
    });
    expect(localStorage.getItem("hilton-rides-theme")).toBe("light");
  });
});
