/**
 * Premium-redesign task 14.2: accessibility sweep.
 *
 * For every route in the shared sweep list (Requirement 21.1 plus /about,
 * /services, a real /fleet/{slug}, the legal pages and a 404), in both
 * Resolved_Themes:
 *   - axe-core with the wcag2a / wcag2aa / wcag21aa tags; fails on any
 *     serious or critical violation (Req 26.7)
 *   - exactly one rendered `h1` and no skipped heading levels (Req 2.5)
 *   - landmarks: one `main`, a `contentinfo` footer, and a `banner` header and
 *     `nav` where the layout provides them; the skip link is the first
 *     focusable element and targets #main-content (Req 26.4)
 *   - visible focus on the first few Tab stops: a non-none outline or
 *     box-shadow whose colour has an approximate contrast of at least 3:1
 *     against the background behind it (Req 26.5)
 *   - every visible form field has an accessible name, and every invalid
 *     field's error is linked with `aria-describedby` (Req 26.6)
 * Plus a validation test on the sign-in, registration and contact forms:
 * submitting them empty shows client-side errors that must be linked to
 * their fields (Req 26.6).
 *
 * Layout exceptions (documented, asserted as such):
 *   - The auth layout (/login, /register and every signed-out redirect to
 *     /login) and the root not-found page have no site header/navbar, so no
 *     `banner` or `nav` landmark is expected there. They still render `main`
 *     and the root-layout footer.
 *
 * Read-only: every non-GET/HEAD request is aborted, so no form, sign-in,
 * registration or booking can reach the server or hosted Supabase. The
 * validation test only triggers react-hook-form/zod errors, which run before
 * any request.
 *
 * Reduced motion is emulated so scroll-reveal content (opacity 0 until in
 * view) is in its final state when axe measures colour contrast.
 *
 * Not covered: signed-in dashboard, admin shell and signed-in navbar (no test
 * credentials); the focus check is approximate (it ignores images and
 * gradients behind the indicator).
 *
 * Run against a production server on port 3000, for example
 * `npx next build && npx next start -p 3000`, then:
 *   npx playwright test tests/e2e/a11y-sweep.spec.ts --project=msedge
 */
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { blockWrites, settleCookieBanner } from "./helpers/read-only";
import { ROUTES, THEMES, gotoRoute, resolvePath, settle, type RouteCase } from "./helpers/routes";

test.use({ video: "off", viewport: { width: 1280, height: 800 }, reducedMotion: "reduce" });
test.describe.configure({ timeout: 90_000 });
if (process.env.PW_CHROMIUM_PATH) {
  test.use({ launchOptions: { executablePath: process.env.PW_CHROMIUM_PATH } });
}

const AXE_TAGS = ["wcag2a", "wcag2aa", "wcag21aa"];
const FOCUS_STOPS = 6;
const MIN_FOCUS_CONTRAST = 3;

/** Routes rendered by the auth layout or the root not-found page (no navbar). */
const hasSiteHeader = (route: RouteCase, path: string) =>
  route.landing !== "login" && route.landing !== "404" && !/^\/(login|register)\b/.test(path);

async function runAxe(page: Page) {
  const results = await new AxeBuilder({ page }).withTags(AXE_TAGS).analyze();
  return results.violations
    .filter((v) => v.impact === "serious" || v.impact === "critical")
    .map((v) => ({
      id: v.id,
      impact: v.impact,
      help: v.help,
      nodes: v.nodes.slice(0, 5).map((n) => `${n.target.join(" ")} :: ${n.failureSummary?.split("\n")[1]?.trim() ?? ""}`),
    }));
}

/** Rendered headings in DOM order, ignoring aria-hidden and display:none ones. */
async function headingOutline(page: Page) {
  return page.evaluate(() => {
    const rendered = (el: Element) =>
      !el.closest("[aria-hidden='true']") && (el as HTMLElement).checkVisibility?.() !== false;
    return Array.from(document.querySelectorAll("h1,h2,h3,h4,h5,h6,[role='heading']"))
      .filter(rendered)
      .map((el) => ({
        level: Number(el.getAttribute("aria-level") ?? el.tagName.slice(1)) || 2,
        text: (el.textContent ?? "").trim().slice(0, 60),
      }));
  });
}

async function landmarks(page: Page) {
  return page.evaluate(() => {
    const sectioning = "article,aside,main,nav,section";
    const topLevel = (sel: string, role: string) =>
      Array.from(document.querySelectorAll(`${sel}, [role='${role}']`)).filter(
        (el) => el.getAttribute("role") === role || !el.parentElement?.closest(sectioning),
      ).length;
    return {
      main: document.querySelectorAll("main, [role='main']").length,
      banner: topLevel("header", "banner"),
      contentinfo: topLevel("footer", "contentinfo"),
      nav: document.querySelectorAll("nav, [role='navigation']").length,
      mainTarget: !!document.getElementById("main-content"),
    };
  });
}

/** Describes the focused element's indicator and its approximate contrast. */
async function focusedIndicator(page: Page) {
  return page.evaluate(() => {
    const el = document.activeElement as HTMLElement | null;
    if (!el || el === document.body) return null;
    const ctx = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
    const rgba = (color: string): [number, number, number, number] => {
      ctx.clearRect(0, 0, 1, 1);
      ctx.fillStyle = "#000";
      ctx.fillStyle = color;
      ctx.fillRect(0, 0, 1, 1);
      const d = ctx.getImageData(0, 0, 1, 1).data;
      return [d[0], d[1], d[2], d[3] / 255];
    };
    const over = (top: number[], base: number[]) =>
      [0, 1, 2].map((i) => top[i] * top[3] + base[i] * (1 - top[3]));
    // Background behind the indicator: the parent chain, composited from the root.
    const chain: HTMLElement[] = [];
    for (let n = el.parentElement; n; n = n.parentElement) chain.push(n);
    let bg = [255, 255, 255];
    for (const n of chain.reverse()) {
      const c = rgba(getComputedStyle(n).backgroundColor);
      if (c[3] > 0) bg = over(c, bg);
    }
    const style = getComputedStyle(el);
    const outlineWidth = parseFloat(style.outlineWidth) || 0;
    const hasOutline = style.outlineStyle !== "none" && outlineWidth > 0;
    // Box-shadow layers that draw something: a visible colour and a spread or blur.
    const layers = (style.boxShadow === "none" ? "" : style.boxShadow)
      .split(/,(?![^(]*\))/)
      .map((layer) => {
        const color = layer.match(/(rgba?|oklch|oklab|lab|lch|color|hsla?)\([^)]*\)|#[0-9a-f]{3,8}/i)?.[0] ?? null;
        const lengths = layer.replace(color ?? "", "").match(/-?[\d.]+px/g)?.map(parseFloat) ?? [];
        return { color, blur: lengths[2] ?? 0, spread: lengths[3] ?? 0 };
      })
      .filter((l) => l.color && rgba(l.color)[3] > 0 && (l.spread > 0 || l.blur > 0));
    const hasShadow = layers.length > 0;
    const lum = (c: number[]) => {
      const [r, g, b] = c.map((v) => {
        const s = v / 255;
        return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const ratio = (color: string) => {
      const fg = over(rgba(color), bg);
      const [a, b] = [lum(fg), lum(bg)].sort((x, y) => y - x);
      return Math.round(((a + 0.05) / (b + 0.05)) * 100) / 100;
    };
    // Approximate: the best-contrasting indicator part against the background.
    const candidates = [
      ...(hasOutline ? [style.outlineColor] : []),
      ...layers.filter((l) => l.spread > 0).map((l) => l.color!),
    ];
    const contrast = candidates.length ? Math.max(...candidates.map(ratio)) : null;
    const name = (el.getAttribute("aria-label") ?? el.textContent ?? "").trim().slice(0, 40);
    return {
      element: `${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ""} "${name}"`,
      text: (el.textContent ?? "").trim(),
      href: el.getAttribute("href"),
      hasIndicator: hasOutline || hasShadow,
      indicator: hasOutline ? `outline ${style.outlineStyle} ${style.outlineWidth} ${style.outlineColor}` : style.boxShadow,
      contrast,
    };
  });
}

/** Visible fields without an accessible name, and invalid fields without a linked error. */
async function fieldProblems(page: Page) {
  return page.evaluate(() => {
    const fields = Array.from(
      document.querySelectorAll<HTMLElement>(
        "input:not([type='hidden']), select, textarea, [role='combobox'], [role='textbox'], [role='listbox'], [role='spinbutton']",
      ),
    ).filter((el) => {
      if (el.closest("[aria-hidden='true']")) return false;
      const r = el.getBoundingClientRect();
      // Visually hidden native inputs behind custom controls still count when they take focus.
      return el.checkVisibility?.() !== false && (r.width > 1 || r.height > 1 || el.tabIndex >= 0);
    });
    const textOf = (ids: string | null) =>
      (ids ?? "")
        .split(/\s+/)
        .filter(Boolean)
        .map((id) => document.getElementById(id)?.textContent?.trim() ?? "")
        .join(" ")
        .trim();
    const describe = (el: HTMLElement) =>
      `${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ""}${el.getAttribute("name") ? `[name=${el.getAttribute("name")}]` : ""}`;
    const unlabelled: string[] = [];
    const ariaLabelOnly: string[] = [];
    const unlinkedErrors: string[] = [];
    for (const el of fields) {
      const labels = (el as HTMLInputElement).labels;
      const labelText = labels ? Array.from(labels).map((l) => l.textContent?.trim()).join(" ").trim() : "";
      const labelledBy = textOf(el.getAttribute("aria-labelledby"));
      const ariaLabel = el.getAttribute("aria-label")?.trim() ?? "";
      const title = el.getAttribute("title")?.trim() ?? "";
      if (!labelText && !labelledBy && !ariaLabel && !title) unlabelled.push(describe(el));
      else if (!labelText && !labelledBy) ariaLabelOnly.push(describe(el));
      if (el.getAttribute("aria-invalid") === "true" && !textOf(el.getAttribute("aria-describedby")))
        unlinkedErrors.push(describe(el));
    }
    // Every rendered field-error message must be referenced by some field.
    const referenced = new Set(
      fields.flatMap((el) => (el.getAttribute("aria-describedby") ?? "").split(/\s+/).filter(Boolean)),
    );
    const orphanErrors = Array.from(document.querySelectorAll<HTMLElement>("form [id$='-error']"))
      .filter((e) => e.textContent?.trim() && !referenced.has(e.id))
      .map((e) => `#${e.id} "${e.textContent?.trim().slice(0, 40)}"`);
    return { count: fields.length, unlabelled, ariaLabelOnly, unlinkedErrors, orphanErrors };
  });
}

for (const theme of THEMES) {
  test.describe(`a11y sweep: ${theme} theme`, () => {
    test.use({ colorScheme: theme });

    for (const route of ROUTES) {
      test(`${route.name}`, async ({ page, playwright, baseURL }, testInfo) => {
        const path = await resolvePath(route, playwright, baseURL!);
        const loadActions: string[] = [];
        const blocked = await blockWrites(page, baseURL!, loadActions);
        await gotoRoute(page, route, path);
        await expect(page.locator("html")).toHaveClass(new RegExp(`\\b${theme}\\b`));
        await settle(page);
        await settleCookieBanner(page);

        // axe-core: serious and critical violations (Req 26.7).
        const violations = await runAxe(page);
        expect.soft(violations, `axe serious/critical violations on ${path}`).toEqual([]);

        // One h1, no skipped levels (Req 2.5).
        const outline = await headingOutline(page);
        const h1s = outline.filter((h) => h.level === 1);
        expect.soft(h1s.map((h) => h.text), `h1 elements on ${path}`).toHaveLength(1);
        const skips: string[] = [];
        outline.reduce((prev, h) => {
          if (h.level > prev + 1) skips.push(`h${prev || "-"} -> h${h.level} "${h.text}"`);
          return h.level;
        }, 0);
        expect.soft(skips, `skipped heading levels on ${path}`).toEqual([]);

        // Landmarks (Req 26.4).
        const lm = await landmarks(page);
        expect.soft(lm.main, `main landmarks on ${path}`).toBe(1);
        expect.soft(lm.mainTarget, `#main-content on ${path}`).toBe(true);
        expect.soft(lm.contentinfo, `contentinfo landmarks on ${path}`).toBeGreaterThanOrEqual(1);
        if (hasSiteHeader(route, path)) {
          expect.soft(lm.banner, `banner landmarks on ${path}`).toBeGreaterThanOrEqual(1);
          expect.soft(lm.nav, `nav landmarks on ${path}`).toBeGreaterThanOrEqual(1);
        } else {
          testInfo.annotations.push({
            type: "layout exception",
            description: `${path}: auth/not-found layout, no banner or nav expected (banner=${lm.banner}, nav=${lm.nav})`,
          });
        }

        // Skip link first, then visible focus on the first Tab stops (Req 26.4, 26.5).
        await page.locator("body").focus();
        await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
        const focusProblems: string[] = [];
        for (let i = 0; i < FOCUS_STOPS; i++) {
          await page.keyboard.press("Tab");
          const f = await focusedIndicator(page);
          if (!f) {
            focusProblems.push(`Tab ${i + 1}: nothing focused`);
            break;
          }
          if (i === 0) {
            expect.soft(f.text, `first focusable element on ${path}`).toBe("Skip to main content");
            expect.soft(f.href, `skip link target on ${path}`).toBe("#main-content");
          }
          if (!f.hasIndicator) focusProblems.push(`Tab ${i + 1}: ${f.element} has no outline or box-shadow`);
          else if (f.contrast !== null && f.contrast < MIN_FOCUS_CONTRAST)
            focusProblems.push(`Tab ${i + 1}: ${f.element} indicator contrast ${f.contrast} (${f.indicator})`);
        }
        expect.soft(focusProblems, `focus indicators on ${path}`).toEqual([]);

        // Labelled fields and linked errors (Req 26.6).
        const fp = await fieldProblems(page);
        expect.soft(fp.unlabelled, `fields without an accessible name on ${path}`).toEqual([]);
        expect.soft(fp.unlinkedErrors, `invalid fields without a linked error on ${path}`).toEqual([]);
        expect.soft(fp.orphanErrors, `field errors not linked from a field on ${path}`).toEqual([]);
        if (fp.ariaLabelOnly.length)
          testInfo.annotations.push({
            type: "aria-label only",
            description: `${path}: ${fp.ariaLabelOnly.join(", ")}`,
          });

        if (loadActions.length)
          testInfo.annotations.push({
            type: "load-time server actions",
            description: `${path}: ${[...new Set(loadActions)].join(", ")}`,
          });
        expect(blocked, `write requests on ${path}`).toEqual([]);
      });
    }

    for (const form of [
      { path: "/login", submit: "Sign In" },
      { path: "/register", submit: "Create Account" },
      { path: "/contact", submit: "Send Message" },
    ]) {
      test(`form validation errors are linked: ${form.path}`, async ({ page, baseURL }) => {
        const blocked = await blockWrites(page, baseURL!);
        await page.goto(form.path);
        await settle(page);
        await settleCookieBanner(page);
        await page.getByRole("button", { name: form.submit, exact: true }).click();
        // Client-side (zod) validation renders errors without any request.
        await expect(page.locator("form [aria-invalid='true']").first()).toBeVisible();
        const invalid = await page.locator("form [aria-invalid='true']").count();
        expect(invalid, "invalid fields after empty submit").toBeGreaterThan(0);

        const fp = await fieldProblems(page);
        expect.soft(fp.unlabelled, "fields without an accessible name").toEqual([]);
        expect.soft(fp.unlinkedErrors, "invalid fields without a linked error").toEqual([]);
        expect.soft(fp.orphanErrors, "field errors not linked from a field").toEqual([]);

        const violations = await runAxe(page);
        expect.soft(violations, `axe serious/critical violations with errors shown on ${form.path}`).toEqual([]);
        expect(blocked, "write requests").toEqual([]);
      });
    }
  });
}
