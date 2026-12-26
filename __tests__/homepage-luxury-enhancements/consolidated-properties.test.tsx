/**
 * Homepage page-level tests (premium-redesign task 12.7).
 *
 * The homepage renders hero, quick booking, Fleet_Section, highlights,
 * testimonials and Luxury_CTA in that order, with one `h1` and no skipped
 * heading levels, on semantic tokens in both themes.
 *
 * **Validates: Requirements 2.5, 4.4, 14.10, 21.1**
 */
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, within, cleanup } from "@testing-library/react";
import * as fc from "fast-check";

vi.mock("next/navigation", () => ({
  usePathname: () => "/",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), prefetch: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

// The page is an async Server Component whose loaders read Supabase through
// cookies(); outside a request scope, resolve them signed out with no fleet.
vi.mock("@/lib/auth/navbar-session", () => ({
  getNavbarState: vi.fn().mockResolvedValue({
    session: null,
    isStaff: false,
    unreadCount: 0,
    selfDriveEnabled: true,
  }),
}));
vi.mock("@/lib/fleet/server/favourite-state", () => ({
  getFavouriteState: vi.fn().mockResolvedValue({ signedIn: false, ids: [] }),
}));
vi.mock("@/lib/fleet/server/home", () => ({
  getHomeFleet: vi.fn().mockResolvedValue({ slides: [], fleet: { status: "ok", vehicles: [] } }),
}));

import HomePage from "@/app/page";
import { QUICK_BOOKING_HEADING } from "@/components/home/quick-booking";
import { HIGHLIGHTS_HEADING } from "@/components/home/highlights-section";
import { TESTIMONIALS_HEADING } from "@/components/home/testimonials-section";
import { LUXURY_CTA_HEADING } from "@/components/home/luxury-cta";

const PICTOGRAPH = /\p{Extended_Pictographic}/u;

async function renderMain() {
  const view = render(await HomePage());
  const main = view.container.querySelector("main");
  if (!main) throw new Error("main landmark missing");
  return { ...view, main };
}

afterEach(() => {
  cleanup();
  document.documentElement.classList.remove("dark");
});

describe("Homepage", () => {
  it("orders the sections hero, quick booking, fleet, highlights, testimonials, CTA", async () => {
    const { main } = await renderMain();
    expect(within(main).getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(within(main).getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual([
      QUICK_BOOKING_HEADING,
      "Explore our fleet",
      HIGHLIGHTS_HEADING,
      TESTIMONIALS_HEADING,
      LUXURY_CTA_HEADING,
    ]);
  });

  it("starts with the h1 and never skips a heading level", async () => {
    const { main } = await renderMain();
    const levels = Array.from(main.querySelectorAll("h1, h2, h3, h4, h5, h6")).map((h) =>
      Number(h.tagName[1]),
    );
    expect(levels[0]).toBe(1);
    levels.slice(1).forEach((level, i) => {
      expect(level).toBeGreaterThan(1);
      expect(level - levels[i]).toBeLessThanOrEqual(1);
    });
  });

  it("contains no emoji and none of the legacy homepage sections", async () => {
    const { main } = await renderMain();
    expect(PICTOGRAPH.test(main.textContent ?? "")).toBe(false);
    expect(main.textContent).not.toMatch(/Luxury Components/i);
  });

  /**
   * Feature: premium-redesign. For either Resolved_Theme the homepage renders,
   * its sections use semantic surface tokens with no inverted `dark:` pair,
   * and the Luxury_CTA stays fixed dark.
   */
  it("renders on semantic tokens in both themes", { timeout: 30_000 }, async () => {
    await fc.assert(
      fc.asyncProperty(fc.constantFrom("light", "dark"), async (theme) => {
        document.documentElement.classList.toggle("dark", theme === "dark");
        const { main, unmount } = await renderMain();
        const sections = Array.from(main.querySelectorAll("section"));
        expect(sections.length).toBeGreaterThanOrEqual(6);
        for (const section of sections) {
          expect(section.className).toMatch(/\bbg-surface(-muted|-inverse)?\b/);
          expect(section.className).not.toMatch(/\bdark:|luxury-/);
        }
        const cta = main.querySelector('[data-testid="luxury-cta"]');
        expect(cta?.className).toContain("bg-surface-inverse");
        unmount();
      }),
      { numRuns: 10 },
    );
  });
});
