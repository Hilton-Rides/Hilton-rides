import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { render, screen } from "@testing-library/react";
import RootLayout from "./layout";

/**
 * Root layout (premium-redesign Requirements 1.8, 3.1, 23.6, 26.4).
 * Colours come from Design_System tokens; the layout carries no legacy
 * luxury-* classes and no inverted dark: pairs.
 */
describe("Root layout", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    localStorage.clear();
  });

  it("renders the html element with lang=en", () => {
    const { container } = render(
      <RootLayout>
        <div>Test Content</div>
      </RootLayout>,
    );

    const html = container.closest("html");
    expect(html).toBeTruthy();
    expect(html?.getAttribute("lang")).toBe("en");
  });

  it("styles the skip link with Design_System tokens only", () => {
    render(
      <RootLayout>
        <div>Test Content</div>
      </RootLayout>,
    );

    const skipLink = screen.getByText("Skip to main content");
    expect(skipLink.className).toContain("focus:bg-accent-gold");
    expect(skipLink.className).toContain("focus:text-accent-gold-foreground");
  });

  it("renders no legacy luxury-* classes or inverted dark: pairs", () => {
    const { container } = render(
      <RootLayout>
        <div>Test Content</div>
      </RootLayout>,
    );

    const html = container.closest("html")?.outerHTML ?? container.innerHTML;
    expect(html).not.toMatch(/\bluxury-(?:black|gold|cream)\b/);
    expect(html).not.toMatch(/\bdark:(?:bg|text|border)-/);
  });

  it("renders the skip to main content link for accessibility", () => {
    render(
      <RootLayout>
        <div>Test Content</div>
      </RootLayout>,
    );

    const skipLink = screen.getByText("Skip to main content");
    expect(skipLink.getAttribute("href")).toBe("#main-content");
  });
});
