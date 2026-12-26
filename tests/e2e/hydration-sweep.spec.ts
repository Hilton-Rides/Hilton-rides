/**
 * Premium-redesign task 14.1: hydration sweep.
 *
 * Loads every route in Requirement 21.1 (plus /about, /services, a real
 * /fleet/{slug}, /vehicles?category=suvs, the legal pages and a 404) in both
 * Resolved_Themes, switches theme once on each route, and follows one
 * client-side navigation path. Fails on any console message or page error that
 * looks like a React hydration mismatch.
 *
 * Requirements: 23.1, 23.8, 10.9, 8.6
 *
 * Read-only: it only loads pages and opens the theme menu. It never submits a
 * form, signs in, registers or creates a booking.
 *
 * Signed-in coverage: /dashboard, /admin/* and /booking/payment/{id} redirect
 * to /login when signed out, so this sweep covers the login page they land on.
 * Hydration of the signed-in dashboard, admin shell and signed-in navbar is
 * NOT covered: no test credentials exist in `.env.test`.
 *
 * Run against a production server on port 3000 (the config's webServer reuses
 * it), for example `npx next build && npx next start -p 3000`, then:
 *   npx playwright test tests/e2e/hydration-sweep.spec.ts --project=msedge
 */
import { expect, test, type Page } from "@playwright/test";
import {
  ROUTES,
  THEMES,
  gotoRoute,
  opposite,
  resolvePath,
  settle,
  switchTheme,
} from "./helpers/routes";

test.use({ video: "off", viewport: { width: 1280, height: 800 } });
// Data-backed pages query the hosted Supabase project; cold first requests can
// take longer than the default 30 s.
test.describe.configure({ timeout: 90_000 });
if (process.env.PW_CHROMIUM_PATH) {
  test.use({ launchOptions: { executablePath: process.env.PW_CHROMIUM_PATH } });
}

const HYDRATION_PATTERNS: RegExp[] = [
  /Hydration failed/i,
  /did not match/i,
  /Text content does not match/i,
  /hydration/i,
  /Minified React error #(418|423|425)\b/,
  /react\.dev\/errors\/(418|423|425)\b/,
];

const isHydrationMessage = (text: string) => HYDRATION_PATTERNS.some((re) => re.test(text));

/** Collects hydration-looking console messages and page errors on `page`. */
function watchHydration(page: Page): string[] {
  const found: string[] = [];
  page.on("console", (msg) => {
    const text = msg.text();
    if (isHydrationMessage(text)) found.push(`console.${msg.type()}: ${text}`);
  });
  page.on("pageerror", (error) => {
    const text = `${error.name}: ${error.message}`;
    if (isHydrationMessage(text)) found.push(`pageerror: ${text}`);
  });
  return found;
}

for (const theme of THEMES) {
  test.describe(`hydration sweep: ${theme} theme`, () => {
    test.use({ colorScheme: theme });

    for (const route of ROUTES) {
      test(`${route.name}: initial load and theme switch`, async ({ page, playwright, baseURL }) => {
        const path = await resolvePath(route, playwright, baseURL!);
        const errors = watchHydration(page);

        await gotoRoute(page, route, path);

        await expect(page.locator("html")).toHaveClass(new RegExp(`\\b${theme}\\b`));
        await settle(page);
        expect(errors, `hydration messages on initial load of ${path}`).toEqual([]);

        await switchTheme(page, opposite(theme));
        expect(errors, `hydration messages after theme switch on ${path}`).toEqual([]);
      });
    }

    test("client navigation: home -> /vehicles -> /about, then theme switch", async ({ page }) => {
      const errors = watchHydration(page);
      await page.goto("/");
      await settle(page);
      const nav = page.getByRole("navigation", { name: "Main navigation" });
      // Survives only client-side navigations; a full page load clears it.
      await page.evaluate(() => ((window as unknown as { __sweep: boolean }).__sweep = true));

      await nav.getByRole("link", { name: "Book Now" }).click();
      await expect(page).toHaveURL(/\/vehicles$/);
      await settle(page);

      await nav.getByRole("link", { name: "About" }).click();
      await expect(page).toHaveURL(/\/about$/);
      await settle(page);

      expect(
        await page.evaluate(() => (window as unknown as { __sweep?: boolean }).__sweep),
        "navigations were client-side",
      ).toBe(true);

      await switchTheme(page, opposite(theme));
      expect(errors, "hydration messages during client navigation").toEqual([]);
    });
  });
}
