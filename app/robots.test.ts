/**
 * robots.txt rules match the current routes (premium-redesign task 14.6).
 *
 * **Validates: Requirements 26.1**
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import robots from "./robots";

/** Longest-match robots evaluation (allow wins ties), as Googlebot applies it. */
function isAllowed(path: string, allow: string[], disallow: string[]): boolean {
  const longest = (rules: string[]) =>
    Math.max(-1, ...rules.filter((r) => path.startsWith(r)).map((r) => r.length));
  return longest(allow) >= longest(disallow);
}

function rule() {
  const { rules } = robots();
  const list = Array.isArray(rules) ? rules : [rules];
  expect(list).toHaveLength(1);
  const [r] = list;
  expect(r.userAgent).toBe("*");
  const arr = (v: string | string[] | undefined) => (Array.isArray(v) ? v : v ? [v] : []);
  return { allow: arr(r.allow), disallow: arr(r.disallow) };
}

afterEach(() => vi.unstubAllEnvs());

describe("robots", () => {
  it.each([
    "/",
    "/vehicles",
    "/vehicles?category=suvs",
    "/fleet/mercedes-benz-s-class-2024",
    "/about",
    "/services",
    "/how-it-works",
    "/why-choose-us",
    "/contact",
    "/faq",
    "/legal/terms",
  ])("allows the public route %s", (path) => {
    const { allow, disallow } = rule();
    expect(isAllowed(path, allow, disallow)).toBe(true);
  });

  it.each([
    "/admin",
    "/admin/bookings",
    "/dashboard",
    "/booking/payment/123",
    "/booking/confirmation",
    "/booking/8b0f7c7e-3c1a-4a0e-9d3b-1f2e3d4c5b6a",
    "/guest/booking",
    "/api/health",
    "/auth/callback",
  ])("disallows the private route %s", (path) => {
    const { allow, disallow } = rule();
    expect(isAllowed(path, allow, disallow)).toBe(false);
  });

  it("points the sitemap at the absolute site URL", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://example.test/");
    expect(robots().sitemap).toBe("https://example.test/sitemap.xml");
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "");
    expect(robots().sitemap).toBe("https://hilton-rides.com/sitemap.xml");
  });
});
