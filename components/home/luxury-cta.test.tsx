/**
 * Luxury_CTA (premium-redesign task 11).
 *
 * **Validates: Requirements 20.1, 20.3, 20.4, 22.3, 22.4**
 */
import { describe, it, expect, afterEach } from "vitest";
import { renderToString } from "react-dom/server";
import { render, screen, cleanup, within } from "@testing-library/react";
import { LUXURY_CTA_HEADING, LUXURY_CTA_LINE, LuxuryCta } from "./luxury-cta";

afterEach(cleanup);

function words(text: string): string[] {
  return text.trim().split(/\s+/).filter(Boolean);
}

describe("LuxuryCta", () => {
  it("renders exactly one heading, an h2 with the CTA title", () => {
    const { container } = render(<LuxuryCta />);
    const headings = container.querySelectorAll("h1, h2, h3, h4, h5, h6");
    expect(headings).toHaveLength(1);
    expect(screen.getByRole("heading", { level: 2, name: LUXURY_CTA_HEADING })).toBeInTheDocument();
  });

  it("renders one supporting sentence of at most 25 words", () => {
    const { container } = render(<LuxuryCta />);
    const paragraphs = container.querySelectorAll("p");
    expect(paragraphs).toHaveLength(1);
    expect(paragraphs[0].textContent).toBe(LUXURY_CTA_LINE);
    expect(words(LUXURY_CTA_LINE).length).toBeLessThanOrEqual(25);
    // One sentence: a single terminal full stop at the end.
    expect(LUXURY_CTA_LINE.match(/[.!?]/g)).toHaveLength(1);
    expect(LUXURY_CTA_LINE.trim().endsWith(".")).toBe(true);
  });

  it("links Book Now (primary, first) and Explore Fleet to the Fleet_Page", () => {
    render(<LuxuryCta />);
    const section = screen.getByRole("region", { name: LUXURY_CTA_HEADING });
    const links = within(section).getAllByRole("link");
    expect(links.map((l) => l.textContent?.trim())).toEqual(["Book Now", "Explore Fleet"]);
    for (const link of links) expect(link).toHaveAttribute("href", "/vehicles");
  });

  it("uses the fixed-dark tokens with no theme inversion", () => {
    render(<LuxuryCta />);
    const section = screen.getByTestId("luxury-cta");
    expect(section.className).toContain("bg-surface-inverse");
    expect(section.className).toContain("text-text-on-inverse");
    const html = section.outerHTML;
    expect(html).not.toMatch(/dark:/);
    expect(html).not.toMatch(/#[0-9a-f]{3,8}\b|rgba?\(/i);
    expect(html).toContain("accent-gold-on-inverse");
  });

  it("stacks the links vertically at full width below 640px with at least 44px targets", () => {
    render(<LuxuryCta />);
    const links = within(screen.getByTestId("luxury-cta")).getAllByRole("link");
    const group = links[0].parentElement!;
    expect(group.className).toMatch(/(^|\s)flex-col(\s|$)/);
    expect(group.className).toContain("sm:flex-row");
    for (const link of links) {
      expect(link.className).toMatch(/(^|\s)w-full(\s|$)/);
      expect(link.className).toContain("sm:w-auto");
      expect(link.className).toContain("min-h-12");
    }
  });

  it("limits hover motion to transform and filter, lifting only when motion is allowed", () => {
    render(<LuxuryCta />);
    for (const link of within(screen.getByTestId("luxury-cta")).getAllByRole("link")) {
      expect(link.className).toContain("transition-[transform,filter]");
      expect(link.className).toContain("motion-safe:hover:-translate-y-0.5");
      expect(link.className).not.toMatch(/(^|\s)hover:(-?translate|scale)/);
    }
  });

  it("is server-renderable and appends extra section classes", () => {
    const html = renderToString(<LuxuryCta className="rounded-2xl" />);
    expect(html).toContain(LUXURY_CTA_HEADING);
    const container = document.createElement("div");
    container.innerHTML = html;
    expect(container.querySelector("section")?.classList).toContain("rounded-2xl");
  });
});
