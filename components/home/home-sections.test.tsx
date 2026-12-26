/**
 * Homepage highlights strip and testimonials (premium-redesign task 12.7).
 *
 * **Validates: Requirements 2.5, 4.4, 14.10**
 */
import { describe, it, expect, afterEach } from "vitest";
import { render, screen, within, cleanup } from "@testing-library/react";
import { HIGHLIGHTS, HIGHLIGHTS_HEADING, HighlightsSection } from "./highlights-section";
import { TESTIMONIALS, TESTIMONIALS_HEADING, TestimonialsSection } from "./testimonials-section";

const PICTOGRAPH = /\p{Extended_Pictographic}/u;

afterEach(cleanup);

describe("HighlightsSection", () => {
  it("renders one h2, an h3 per highlight, a link to Why Choose Us and no emoji", () => {
    const { container } = render(<HighlightsSection />);
    const section = screen.getByRole("region", { name: HIGHLIGHTS_HEADING });

    expect(within(section).getAllByRole("heading", { level: 2 })).toHaveLength(1);
    expect(within(section).getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toEqual(
      HIGHLIGHTS.map((h) => h.title),
    );
    expect(within(section).getByRole("link", { name: /all our benefits/i })).toHaveAttribute(
      "href",
      "/why-choose-us",
    );
    expect(PICTOGRAPH.test(section.textContent ?? "")).toBe(false);
    expect(container.innerHTML).not.toMatch(/\bdark:|luxury-/);
  });
});

describe("TestimonialsSection", () => {
  it("renders every quote with its author and a text rating under one h2", () => {
    const { container } = render(<TestimonialsSection />);
    const section = screen.getByRole("region", { name: TESTIMONIALS_HEADING });

    expect(within(section).getAllByRole("heading")).toHaveLength(1);
    const figures = within(section).getAllByRole("figure");
    expect(figures).toHaveLength(TESTIMONIALS.length);
    TESTIMONIALS.forEach((t, i) => {
      expect(figures[i]).toHaveTextContent(t.quote);
      expect(figures[i]).toHaveTextContent(t.name);
      expect(within(figures[i]).getByRole("img", { name: `Rated ${t.rating} out of 5` })).toBeInTheDocument();
    });
    expect(PICTOGRAPH.test(section.textContent ?? "")).toBe(false);
    expect(container.innerHTML).not.toMatch(/\bdark:|luxury-/);
  });
});
