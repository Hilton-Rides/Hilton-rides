/**
 * Shared route list and helpers for the premium-redesign Playwright sweeps
 * (task 14.1 hydration sweep, task 14.2 accessibility sweep).
 *
 * The routes cover Requirement 21.1 plus /about, /services, a real
 * /fleet/{slug}, /vehicles?category=suvs, the legal pages and a 404. Signed-in
 * routes (/dashboard, /admin/*, /booking/payment/{id}) redirect to /login when
 * signed out, so the sweeps cover the login page they land on.
 */
import { expect, type Page, type PlaywrightWorkerArgs } from "@playwright/test";

export const THEMES = ["light", "dark"] as const;
export type Theme = (typeof THEMES)[number];

export const opposite = (theme: Theme): Theme => (theme === "dark" ? "light" : "dark");

/** Real slug and vehicle id, discovered from the running app (not hardcoded). */
export type Discovered = { slug: string; vehicleId: string };
let discovered: Promise<Discovered> | null = null;

/** Cached per worker; the request context outlives any single test. */
export function discover(
  playwright: PlaywrightWorkerArgs["playwright"],
  baseURL: string,
): Promise<Discovered> {
  discovered ??= (async () => {
    const request = await playwright.request.newContext({ baseURL });
    const sitemap = await (await request.get("/sitemap.xml")).text();
    const slug = sitemap.match(/<loc>[^<]*\/fleet\/([^<\/?#]+)<\/loc>/)?.[1];
    const fleet = await (await request.get("/vehicles")).text();
    const vehicleId = fleet.match(
      /href="\/booking\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/i,
    )?.[1];
    await request.dispose();
    if (!slug) throw new Error("No /fleet/{slug} entry in /sitemap.xml");
    if (!vehicleId) throw new Error("No /booking/{vehicleId} link on /vehicles");
    return { slug: decodeURIComponent(slug), vehicleId };
  })();
  discovered.catch(() => (discovered = null));
  return discovered;
}

export type Landing = "page" | "login" | "404";
export type RouteCase = {
  name: string;
  path: string | ((d: Discovered) => string);
  landing?: Landing;
};

export const ADMIN_PATHS = [
  "/admin",
  "/admin/activity-log",
  "/admin/analytics",
  "/admin/bookings",
  "/admin/customers",
  "/admin/discount-codes",
  "/admin/drivers",
  "/admin/maintenance",
  "/admin/notifications",
  "/admin/partners",
  "/admin/payments",
  "/admin/pricing",
  "/admin/settings",
  "/admin/support",
  "/admin/vehicles",
];

export const ROUTES: RouteCase[] = [
  { name: "homepage", path: "/" },
  { name: "fleet page", path: "/vehicles" },
  { name: "fleet page filtered", path: "/vehicles?category=suvs" },
  { name: "vehicle details", path: (d) => `/fleet/${encodeURIComponent(d.slug)}` },
  { name: "vehicle comparison", path: "/vehicles/compare" },
  { name: "booking", path: (d) => `/booking/${d.vehicleId}` },
  {
    name: "payment (signed out)",
    path: "/booking/payment/00000000-0000-4000-8000-000000000000",
    landing: "login",
  },
  { name: "booking confirmation", path: "/booking/confirmation" },
  { name: "guest booking", path: "/guest/booking" },
  { name: "dashboard (signed out)", path: "/dashboard", landing: "login" },
  { name: "sign in", path: "/login" },
  { name: "register", path: "/register" },
  { name: "contact", path: "/contact" },
  { name: "faq", path: "/faq" },
  { name: "how it works", path: "/how-it-works" },
  { name: "why choose us", path: "/why-choose-us" },
  { name: "about", path: "/about" },
  { name: "services", path: "/services" },
  { name: "legal terms", path: "/legal/terms" },
  { name: "legal privacy", path: "/legal/privacy" },
  { name: "legal cookies", path: "/legal/cookies" },
  { name: "not found", path: "/this-route-does-not-exist-hydration-sweep", landing: "404" },
  ...ADMIN_PATHS.map((path) => ({
    name: `${path} (signed out)`,
    path,
    landing: "login" as const,
  })),
];

/** Resolves a route's path, discovering the slug/vehicle id when needed. */
export async function resolvePath(
  route: RouteCase,
  playwright: PlaywrightWorkerArgs["playwright"],
  baseURL: string,
): Promise<string> {
  return typeof route.path === "string" ? route.path : route.path(await discover(playwright, baseURL));
}

/** Navigates to `path` and asserts the landing status / redirect for `route`. */
export async function gotoRoute(page: Page, route: RouteCase, path: string) {
  const response = await page.goto(path);
  const landing = route.landing ?? "page";
  if (landing === "404") {
    expect(response?.status()).toBe(404);
  } else {
    expect(response?.status(), `status of ${page.url()}`).toBeLessThan(400);
  }
  if (landing === "login") await expect(page).toHaveURL(/\/login\?redirectTo=/);
}

/** Waits until the page has hydrated and any recoverable errors are reported. */
export async function settle(page: Page) {
  await page.waitForLoadState("networkidle", { timeout: 15_000 }).catch(() => {});
  const toggle = page.getByRole("button", { name: /^Theme/ });
  if (await toggle.count()) {
    // The toggle's name changes from "Theme" to "Theme: ..." after mount.
    await expect(page.getByRole("button", { name: /^Theme: / })).toHaveCount(1);
  }
  await page.waitForTimeout(500);
}

/**
 * Switches to `target`. Uses the Theme_Toggle when the page has one; pages
 * without the navbar (auth layout, 404) switch through the OS preference,
 * which next-themes follows while the choice is "system".
 */
export async function switchTheme(page: Page, target: Theme) {
  const toggle = page.getByRole("button", { name: /^Theme: / });
  if (await toggle.count()) {
    await toggle.click();
    await page.getByRole("menuitemradio", { name: target === "dark" ? "Dark" : "Light" }).click();
  } else {
    await page.emulateMedia({ colorScheme: target });
  }
  await expect(page.locator("html")).toHaveClass(new RegExp(`\\b${target}\\b`));
  await page.waitForTimeout(500);
}
