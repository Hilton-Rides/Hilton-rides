/**
 * Premium-redesign task 14.3: responsive and layout sweep.
 *
 * Requirements: 25.1, 25.2, 25.3, 20.2
 *
 *   - No horizontal scrolling (Req 25.1): every route in the shared sweep list
 *     at 360, 390, 768, 1024, 1280 and 1440 px wide, in the light theme, plus
 *     a dark-theme spot check of every route at 360 px. The check is
 *     `document.documentElement.scrollWidth <= clientWidth`; a failure lists
 *     the outermost elements that extend past the viewport edge.
 *     Each route is loaded once at 360 px and then resized upward, so the
 *     widths are checked after a resize rather than a fresh load.
 *   - Card columns (Req 25.2): on /vehicles and the homepage Fleet_Section,
 *     the number of distinct card `left` offsets in the first row is 1 below
 *     640 px, 2 from 640 to 1023 px and 3 from 1024 px (360, 639, 640, 768,
 *     1023, 1024 and 1280 px). With fewer cards than columns the expected
 *     count is the number of cards.
 *   - Touch targets (Req 25.3): at 360 and 768 px, every visible `a[href]`,
 *     `button`, `input`, `select`, `textarea`, `[role=button]` and `summary`
 *     on every route, and every control in the open Mobile_Menu (with its
 *     groups expanded), is at least 44 x 44 px (0.5 px rounding tolerance).
 *   - Luxury_CTA height (Req 20.2): at most 480 px below 1024 px wide (360,
 *     390, 768, 1023) and at most 360 px from 1024 px (1024, 1280, 1440), on
 *     the homepage and on /why-choose-us, which also renders it.
 *
 * Touch-target rules (documented; exempt controls are listed as annotations):
 *   1. Inline text link (WCAG 2.5.8 "inline" exception): an `a` whose
 *      computed display is `inline` and whose nearest block container has
 *      other text, so the link sits inside a sentence and its height is set
 *      by the line height of the surrounding text.
 *   2. Legal copy: links inside the `main` element of /legal/* pages that are
 *      part of the document text (`p`, `li`, `td`, `dd`), because the legal
 *      documents are running prose where WCAG 2.5.8's inline exception
 *      applies even when a list item holds only the link.
 *   3. Visually hidden native inputs (box of 1 px or less, `opacity: 0` or
 *      clipped) behind a custom control are measured by their `label`, which
 *      is the real target; a hidden input without a label is reported.
 *   4. A checkbox or radio is measured as the union of its own box and its
 *      `label`, because the label is part of the target.
 *   5. Controls that are not rendered (`display: none`, `visibility: hidden`,
 *      collapsed `details`) or are 1 px or less (the skip link until it takes
 *      focus) are not targets.
 *
 * Read-only: every non-GET/HEAD request is aborted (shared `blockWrites`); the
 * only interactions are viewport resizes, opening the Mobile_Menu and
 * expanding its groups. Reduced motion is emulated so reveals and the drawer
 * are in their final position when measured, and the cookie banner is waited
 * for so its controls are measured in place.
 *
 * Not covered: signed-in dashboard, admin shell and signed-in navbar (no test
 * credentials; those routes land on /login); controls revealed only by other
 * interactions (open dropdowns, modals, the gallery lightbox, the Fleet_Page
 * filter panel); 390, 1024, 1280 and 1440 px in the dark theme.
 *
 * Run against a production server on port 3000, for example
 * `npx next build && npx next start -p 3000`, then:
 *   npx playwright test tests/e2e/layout-sweep.spec.ts --project=msedge
 */
import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { blockWrites, settleCookieBanner } from "./helpers/read-only";
import { ROUTES, gotoRoute, resolvePath, settle, type RouteCase } from "./helpers/routes";

const HEIGHT = 800;
const OVERFLOW_WIDTHS = [360, 390, 768, 1024, 1280, 1440];
const TOUCH_WIDTHS = [360, 768];
const MIN_TARGET = 44;
const TOLERANCE = 0.5;

test.use({ video: "off", viewport: { width: 360, height: HEIGHT }, reducedMotion: "reduce" });
test.describe.configure({ timeout: 120_000 });
if (process.env.PW_CHROMIUM_PATH) {
  test.use({ launchOptions: { executablePath: process.env.PW_CHROMIUM_PATH } });
}

/** Loads a route read-only, waits for hydration and the cookie banner. */
async function load(page: Page, route: RouteCase, path: string, baseURL: string) {
  const blocked = await blockWrites(page, baseURL, []);
  await gotoRoute(page, route, path);
  await settle(page);
  await settleCookieBanner(page);
  return blocked;
}

async function resize(page: Page, width: number) {
  await page.setViewportSize({ width, height: HEIGHT });
  // Two frames for layout and any resize listeners, then a short pause.
  await page.evaluate(
    () => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))),
  );
  await page.waitForTimeout(250);
}

/** scrollWidth vs clientWidth, plus the outermost elements past the viewport edge. */
async function horizontalOverflow(page: Page) {
  return page.evaluate((tolerance) => {
    const root = document.documentElement;
    const clientWidth = root.clientWidth;
    const scrollWidth = root.scrollWidth;
    const describe = (el: Element) => {
      const id = el.id ? `#${el.id}` : "";
      const testId = el.getAttribute("data-testid");
      const cls = typeof el.className === "string" ? el.className.trim().split(/\s+/).slice(0, 6).join(".") : "";
      return `${el.tagName.toLowerCase()}${id}${testId ? `[data-testid=${testId}]` : ""}${cls ? `.${cls}` : ""}`;
    };
    // An ancestor that clips or scrolls horizontally contains its children's overflow.
    const clipped = (el: Element) => {
      for (let n = el.parentElement; n && n !== root && n !== document.body; n = n.parentElement) {
        const ox = getComputedStyle(n).overflowX;
        if (ox !== "visible") return true;
      }
      return false;
    };
    const past = (el: Element) => {
      const r = el.getBoundingClientRect();
      if (r.width === 0 && r.height === 0) return false;
      return r.right > clientWidth + tolerance || r.left < -tolerance;
    };
    const offenders: string[] = [];
    if (scrollWidth > clientWidth) {
      for (const el of Array.from(document.body.querySelectorAll("*"))) {
        if (!past(el) || clipped(el)) continue;
        if (el.parentElement && el.parentElement !== document.body && past(el.parentElement)) continue;
        const r = el.getBoundingClientRect();
        const fixed = getComputedStyle(el).position === "fixed" ? " (fixed)" : "";
        offenders.push(`${describe(el)} left=${Math.round(r.left)} right=${Math.round(r.right)}${fixed}`);
        if (offenders.length >= 8) break;
      }
    }
    return { scrollWidth, clientWidth, offenders };
  }, TOLERANCE);
}

type TargetReport = { failures: string[]; exempt: string[]; checked: number };

/** Touch-target sizes of every visible control inside `scope` (rules in the file header). */
async function touchTargets(page: Page, scope: string): Promise<TargetReport> {
  return page.evaluate(
    ({ scope, min, tolerance }) => {
      const container = document.querySelector(scope);
      if (!container) return { failures: [`no ${scope}`], exempt: [], checked: 0 };
      const legal = /^\/legal\//.test(location.pathname);
      const describe = (el: Element) => {
        const name = (el.getAttribute("aria-label") ?? el.textContent ?? el.getAttribute("name") ?? "")
          .replace(/\s+/g, " ")
          .trim()
          .slice(0, 40);
        const id = el.id ? `#${el.id}` : "";
        const type = el.getAttribute("type") ? `[type=${el.getAttribute("type")}]` : "";
        return `${el.tagName.toLowerCase()}${id}${type} "${name}"`;
      };
      const rendered = (el: Element) =>
        (el as HTMLElement).checkVisibility?.({ visibilityProperty: true } as CheckVisibilityOptions) !== false;
      const tiny = (r: DOMRect) => r.width <= 1 || r.height <= 1;
      const visuallyHidden = (el: Element) => {
        const s = getComputedStyle(el);
        return tiny(el.getBoundingClientRect()) || s.opacity === "0" || /rect\(0/.test(s.clip) || s.clipPath === "inset(50%)";
      };
      const isBlock = (el: Element) => !/^inline/.test(getComputedStyle(el).display) || el === container;
      const inSentence = (el: Element) => {
        if (getComputedStyle(el).display !== "inline") return false;
        let block = el.parentElement;
        while (block && !isBlock(block)) block = block.parentElement;
        if (!block) return false;
        const own = (el.textContent ?? "").trim();
        const rest = (block.textContent ?? "").replace(own, "").replace(/\s+/g, "");
        return /[A-Za-z]{2,}/.test(rest);
      };
      const union = (rects: DOMRect[]) => {
        const left = Math.min(...rects.map((r) => r.left));
        const right = Math.max(...rects.map((r) => r.right));
        const top = Math.min(...rects.map((r) => r.top));
        const bottom = Math.max(...rects.map((r) => r.bottom));
        return { width: right - left, height: bottom - top };
      };

      const failures: string[] = [];
      const exempt: string[] = [];
      let checked = 0;
      const controls = Array.from(
        container.querySelectorAll(
          "a[href], button, input:not([type='hidden']), select, textarea, [role='button'], summary",
        ),
      );
      for (const el of controls) {
        if (!rendered(el)) continue;
        const input = el instanceof HTMLInputElement ? el : null;
        const labels = input?.labels ? Array.from(input.labels).filter(rendered) : [];
        let box: { width: number; height: number };
        if (input && visuallyHidden(el)) {
          // Rule 3: the label is the target.
          if (!labels.length) {
            if (tiny(el.getBoundingClientRect())) continue;
            failures.push(`${describe(el)} hidden input without a visible label`);
            continue;
          }
          box = union(labels.map((l) => l.getBoundingClientRect()));
        } else {
          const r = el.getBoundingClientRect();
          if (tiny(r)) continue; // Rule 5.
          if (input && /^(checkbox|radio)$/.test(input.type) && labels.length) {
            box = union([r, ...labels.map((l) => l.getBoundingClientRect())]); // Rule 4.
          } else {
            box = { width: r.width, height: r.height };
          }
        }
        checked++;
        if (box.width >= min - tolerance && box.height >= min - tolerance) continue;
        const size = `${Math.round(box.width * 10) / 10}x${Math.round(box.height * 10) / 10}`;
        if (el.tagName === "A" && inSentence(el)) {
          exempt.push(`inline link ${describe(el)} ${size}`); // Rule 1.
          continue;
        }
        if (el.tagName === "A" && legal && el.closest("main") && el.closest("p, li, td, dd")) {
          exempt.push(`legal copy ${describe(el)} ${size}`); // Rule 2.
          continue;
        }
        failures.push(`${describe(el)} ${size}`);
      }
      return { failures, exempt, checked };
    },
    { scope, min: MIN_TARGET, tolerance: TOLERANCE },
  );
}

function annotateExempt(testInfo: TestInfo, label: string, exempt: string[]) {
  if (exempt.length)
    testInfo.annotations.push({ type: "touch-target exemption", description: `${label}: ${[...new Set(exempt)].join("; ")}` });
}

test.describe("no horizontal scroll: light theme, six widths", () => {
  test.use({ colorScheme: "light" });
  for (const route of ROUTES) {
    test(route.name, async ({ page, playwright, baseURL }) => {
      const path = await resolvePath(route, playwright, baseURL!);
      const blocked = await load(page, route, path, baseURL!);
      for (const width of OVERFLOW_WIDTHS) {
        await resize(page, width);
        const o = await horizontalOverflow(page);
        expect
          .soft(o.scrollWidth, `${path} at ${width}px: scrollWidth ${o.scrollWidth} > clientWidth ${o.clientWidth}; overflowing: ${o.offenders.join(" | ") || "(none found)"}`)
          .toBeLessThanOrEqual(o.clientWidth);
      }
      expect(blocked, `write requests on ${path}`).toEqual([]);
    });
  }
});

test.describe("no horizontal scroll: dark theme at 360px", () => {
  test.use({ colorScheme: "dark" });
  for (const route of ROUTES) {
    test(route.name, async ({ page, playwright, baseURL }) => {
      const path = await resolvePath(route, playwright, baseURL!);
      const blocked = await load(page, route, path, baseURL!);
      await expect(page.locator("html")).toHaveClass(/\bdark\b/);
      const o = await horizontalOverflow(page);
      expect(o.scrollWidth, `${path} at 360px (dark): overflowing: ${o.offenders.join(" | ") || "(none found)"}`).toBeLessThanOrEqual(o.clientWidth);
      expect(blocked, `write requests on ${path}`).toEqual([]);
    });
  }
});

test.describe("card columns", () => {
  test.use({ colorScheme: "light" });
  const COLUMN_CASES = [
    { width: 360, columns: 1 },
    { width: 639, columns: 1 },
    { width: 640, columns: 2 },
    { width: 768, columns: 2 },
    { width: 1023, columns: 2 },
    { width: 1024, columns: 3 },
    { width: 1280, columns: 3 },
  ];
  for (const grid of [
    { name: "fleet page", path: "/vehicles", list: "ul[aria-label='Vehicles']" },
    { name: "homepage Fleet_Section", path: "/", list: "ul[aria-label='Fleet vehicles']" },
  ]) {
    test(grid.name, async ({ page, baseURL }) => {
      const blocked = await load(page, { name: grid.name, path: grid.path }, grid.path, baseURL!);
      const items = page.locator(`${grid.list} > li`);
      await expect(items.first()).toBeVisible();
      for (const c of COLUMN_CASES) {
        await resize(page, c.width);
        const { count, columns } = await page.locator(grid.list).evaluate((list) => {
          const rects = Array.from(list.children).map((li) => li.getBoundingClientRect());
          const top = Math.round(rects[0].top);
          const firstRow = rects.filter((r) => Math.abs(Math.round(r.top) - top) <= 1);
          return { count: rects.length, columns: new Set(firstRow.map((r) => Math.round(r.left))).size };
        });
        expect.soft(columns, `${grid.path} columns at ${c.width}px (${count} cards)`).toBe(Math.min(c.columns, count));
      }
      expect(blocked).toEqual([]);
    });
  }
});

test.describe("touch targets below 1024px", () => {
  test.use({ colorScheme: "light" });
  for (const route of ROUTES) {
    test(route.name, async ({ page, playwright, baseURL }, testInfo) => {
      const path = await resolvePath(route, playwright, baseURL!);
      const blocked = await load(page, route, path, baseURL!);
      for (const width of TOUCH_WIDTHS) {
        await resize(page, width);
        const t = await touchTargets(page, "body");
        expect.soft(t.failures, `${path} at ${width}px: controls under 44x44 (${t.checked} checked)`).toEqual([]);
        annotateExempt(testInfo, `${path} at ${width}px`, t.exempt);
      }
      expect(blocked, `write requests on ${path}`).toEqual([]);
    });
  }

  for (const width of TOUCH_WIDTHS) {
    test(`mobile menu at ${width}px`, async ({ page, baseURL }, testInfo) => {
      await page.setViewportSize({ width, height: HEIGHT });
      const blocked = await load(page, { name: "homepage", path: "/" }, "/", baseURL!);
      await page.getByRole("button", { name: "Open menu" }).click();
      const menu = page.locator("#mobile-menu");
      await expect(menu).toBeVisible();
      const groups = menu.locator("button[aria-expanded='false']");
      while (await groups.count()) {
        await groups.first().click();
      }
      await page.waitForTimeout(300);
      const t = await touchTargets(page, "#mobile-menu");
      expect(t.checked, "controls measured in the mobile menu").toBeGreaterThan(5);
      expect.soft(t.failures, `mobile menu at ${width}px: controls under 44x44`).toEqual([]);
      annotateExempt(testInfo, `mobile menu at ${width}px`, t.exempt);
      expect(blocked).toEqual([]);
    });
  }
});

test.describe("Luxury_CTA height", () => {
  test.use({ colorScheme: "light" });
  const CAPS = [
    { width: 360, max: 480 },
    { width: 390, max: 480 },
    { width: 768, max: 480 },
    { width: 1023, max: 480 },
    { width: 1024, max: 360 },
    { width: 1280, max: 360 },
    { width: 1440, max: 360 },
  ];
  for (const path of ["/", "/why-choose-us"]) {
    test(path, async ({ page, baseURL }, testInfo) => {
      const blocked = await load(page, { name: path, path }, path, baseURL!);
      const cta = page.locator("[data-testid='luxury-cta']");
      await expect(cta).toHaveCount(1);
      const heights: string[] = [];
      for (const c of CAPS) {
        await resize(page, c.width);
        const height = await cta.evaluate((el) => el.getBoundingClientRect().height);
        heights.push(`${c.width}px: ${Math.round(height)}px (cap ${c.max})`);
        expect.soft(height, `Luxury_CTA height on ${path} at ${c.width}px`).toBeLessThanOrEqual(c.max);
      }
      testInfo.annotations.push({ type: "Luxury_CTA heights", description: `${path}: ${heights.join(", ")}` });
      expect(blocked).toEqual([]);
    });
  }
});
