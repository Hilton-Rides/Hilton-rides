/**
 * Premium-redesign checkpoint 7: theme resolution before first paint and
 * keyboard operation of the navbar, dropdowns and mobile menu in a real
 * browser.
 *
 * Requirements: 3.1, 3.3, 3.5, 6.8, 6.9, 6.10, 7.3, 7.4
 *
 * Run against a running server (e.g. `npm run build && npx next start`):
 *   npx playwright test tests/e2e/foundation-checkpoint.spec.ts --project=chromium
 * Set PW_CHROMIUM_PATH to reuse an already-installed Chromium build when the
 * Playwright-pinned browser revision is not downloaded.
 */
import { expect, test, type Page } from "@playwright/test";

// Video needs a separate ffmpeg download; this check does not need it.
test.use({ video: "off" });

if (process.env.PW_CHROMIUM_PATH) {
  test.use({ launchOptions: { executablePath: process.env.PW_CHROMIUM_PATH } });
}

const STORAGE_KEY = "hilton-rides-theme";

type ThemeSnapshot = {
  firstFrame: { className: string; colorScheme: string } | null;
};

/**
 * Records the <html> theme class and color-scheme in the first
 * requestAnimationFrame callback. rAF callbacks run before the frame is
 * painted, so this is the state the first painted frame uses.
 */
async function recordFirstFrame(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { __firstFrame: unknown };
    w.__firstFrame = null;
    requestAnimationFrame(() => {
      const html = document.documentElement;
      w.__firstFrame = {
        className: html.className,
        colorScheme: html.style.colorScheme,
      };
    });
  });
}

async function firstFrame(page: Page): Promise<ThemeSnapshot["firstFrame"]> {
  await page.waitForFunction(
    () => (window as unknown as { __firstFrame: unknown }).__firstFrame !== null,
  );
  return page.evaluate(
    () => (window as unknown as { __firstFrame: ThemeSnapshot["firstFrame"] }).__firstFrame,
  );
}

/** Accessible-ish name of the focused element (aria-label, else text). */
async function focusedName(page: Page): Promise<string> {
  return page.evaluate(() => {
    const el = document.activeElement as HTMLElement | null;
    if (!el || el === document.body) return "<body>";
    return (el.getAttribute("aria-label") ?? el.textContent ?? "")
      .replace(/\s+/g, " ")
      .trim();
  });
}

test.describe("theme resolves before first paint", () => {
  test("server HTML carries the blocking next-themes script before page content", async ({ request }) => {
    const res = await request.get("/about");
    expect(res.ok()).toBe(true);
    const html = await res.text();

    // No theme class is baked into the server HTML; the inline script sets it.
    const htmlTag = html.match(/<html[^>]*>/)![0];
    expect(htmlTag).not.toMatch(/class="[^"]*\b(dark|light)\b/);

    const scriptIndex = html.indexOf(STORAGE_KEY);
    expect(scriptIndex, "next-themes inline script with the storage key").toBeGreaterThan(-1);
    const scriptTag = html.lastIndexOf("<script", scriptIndex);
    const scriptEnd = html.indexOf("</script>", scriptIndex);
    const script = html.slice(scriptTag, scriptEnd);
    // Inline (blocking), not src/async/defer.
    expect(script).not.toMatch(/<script[^>]*\s(src|async|defer)\b/);
    // defaultTheme "system" with enableSystem resolves through the media query.
    expect(script).toContain('"system"');
    expect(script).toMatch(/prefers-color-scheme/);

    // It runs before the navbar and main content are parsed.
    expect(scriptIndex).toBeLessThan(html.indexOf('aria-label="Main navigation"'));
    expect(scriptIndex).toBeLessThan(html.indexOf('id="main-content"'));
  });

  for (const scheme of ["dark", "light"] as const) {
    test(`no stored preference + OS ${scheme}: first frame is ${scheme}`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: scheme });
      await recordFirstFrame(page);
      await page.goto("/about");

      const frame = await firstFrame(page);
      expect(frame?.className.split(/\s+/)).toContain(scheme);
      expect(frame?.className.split(/\s+/)).not.toContain(scheme === "dark" ? "light" : "dark");
      expect(frame?.colorScheme).toBe(scheme);
      expect(await page.evaluate((k) => localStorage.getItem(k), STORAGE_KEY)).toBeNull();
    });
  }

  test("stored preference wins over the OS setting on the first frame", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "dark" });
    await page.addInitScript((k) => localStorage.setItem(k, "light"), STORAGE_KEY);
    await recordFirstFrame(page);
    await page.goto("/about");

    const frame = await firstFrame(page);
    expect(frame?.className.split(/\s+/)).toContain("light");
    expect(frame?.className.split(/\s+/)).not.toContain("dark");
  });

  test("tokens give the two themes different surfaces", async ({ page }) => {
    const bodyColors: Record<string, string> = {};
    for (const scheme of ["dark", "light"] as const) {
      await page.emulateMedia({ colorScheme: scheme });
      await page.goto("/about");
      bodyColors[scheme] = await page.evaluate(
        () => getComputedStyle(document.body).backgroundColor,
      );
    }
    expect(bodyColors.dark).not.toBe(bodyColors.light);
  });

  test("follows an OS change while the preference is system", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await page.goto("/about");
    await expect(page.locator("html")).toHaveClass(/\blight\b/);
    await page.emulateMedia({ colorScheme: "dark" });
    await expect(page.locator("html")).toHaveClass(/\bdark\b/);
  });

  test("choosing Dark from the toggle by keyboard persists across a reload", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await page.goto("/about");
    const toggle = page.getByRole("button", { name: /^Theme: / });
    await toggle.focus();
    await page.keyboard.press("Enter");
    await page.getByRole("menuitemradio", { name: "Dark" }).waitFor();
    // Radix moves focus into the menu; walk to "Dark" and select it.
    await page.getByRole("menuitemradio", { name: "Dark" }).focus();
    await page.keyboard.press("Enter");
    await expect(page.locator("html")).toHaveClass(/\bdark\b/);
    expect(await page.evaluate((k) => localStorage.getItem(k), STORAGE_KEY)).toBe("dark");

    await recordFirstFrame(page);
    await page.reload();
    const frame = await firstFrame(page);
    expect(frame?.className.split(/\s+/)).toContain("dark");
  });
});

test.describe("navbar keyboard pass (desktop 1280px)", () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test("tab order", async ({ page }) => {
    await page.goto("/about");
    const names: string[] = [];
    for (let i = 0; i < 11; i += 1) {
      await page.keyboard.press("Tab");
      names.push(await focusedName(page));
    }
    expect(names.slice(0, 11)).toEqual([
      "Skip to main content",
      "Hilton Rides home",
      "Fleet",
      "Services",
      "About",
      "Contact",
      expect.stringMatching(/^Call /),
      expect.stringMatching(/^Theme/),
      "Sign in",
      "Register",
      "Book Now",
    ]);
    // The mobile menu button is hidden at lg and above, so it is not next.
    await page.keyboard.press("Tab");
    expect(await focusedName(page)).not.toBe("Open menu");
  });

  for (const key of ["Enter", "Space", "ArrowDown"]) {
    test(`${key} opens the Fleet dropdown and focuses its first item`, async ({ page }) => {
      await page.goto("/about");
      const fleet = page.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: "Fleet" });
      await fleet.focus();
      await page.keyboard.press(key);
      const panel = page.getByRole("group", { name: "Fleet" });
      await expect(panel).toBeVisible();
      await expect(fleet).toHaveAttribute("aria-expanded", "true");
      await expect(panel.getByRole("link").first()).toBeFocused();
    });
  }

  test("arrow keys move through items; Escape closes and returns focus", async ({ page }) => {
    await page.goto("/about");
    const services = page.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: "Services" });
    await services.focus();
    await page.keyboard.press("Enter");
    const links = page.getByRole("group", { name: "Services" }).getByRole("link");
    await expect(links.first()).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await expect(links.nth(1)).toBeFocused();
    await page.keyboard.press("ArrowUp");
    await expect(links.first()).toBeFocused();
    await page.keyboard.press("ArrowUp");
    await expect(links.last()).toBeFocused();

    await page.keyboard.press("Escape");
    await expect(page.getByRole("group", { name: "Services" })).toHaveCount(0);
    await expect(services).toBeFocused();
    await expect(services).toHaveAttribute("aria-expanded", "false");
  });

  test("the open panel is on top: its first item receives a real pointer hit", async ({ page }) => {
    await page.goto("/about");
    const fleet = page.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: "Fleet" });
    await fleet.focus();
    await page.keyboard.press("Enter");
    const first = page.getByRole("group", { name: "Fleet" }).getByRole("link").first();
    await expect(first).toBeVisible();
    const hit = await first.evaluate((el) => {
      const r = el.getBoundingClientRect();
      const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return !!top && (top === el || el.contains(top));
    });
    expect(hit).toBe(true);
  });
});

test.describe("mobile menu keyboard pass (390px)", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("opens from the keyboard, traps focus, locks scroll, Escape returns focus", async ({ page }) => {
    await page.goto("/about");
    const toggle = page.getByRole("button", { name: "Open menu" });
    await expect(toggle).toBeVisible();
    // Desktop items are hidden: the toggle follows the logo in the tab order.
    await page.keyboard.press("Tab"); // skip link
    await page.keyboard.press("Tab"); // logo
    await page.keyboard.press("Tab");
    await expect(toggle).toBeFocused();

    await page.keyboard.press("Enter");
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await expect
      .poll(() => page.evaluate(() => getComputedStyle(document.body).overflow))
      .toBe("hidden");

    for (let i = 0; i < 30; i += 1) {
      await page.keyboard.press("Tab");
      const inside = await page.evaluate(() => {
        const d = document.querySelector('[role="dialog"]');
        return !!d && d.contains(document.activeElement);
      });
      expect(inside, `focus inside the drawer after ${i + 1} Tab presses`).toBe(true);
    }
    for (let i = 0; i < 5; i += 1) {
      await page.keyboard.press("Shift+Tab");
      const inside = await page.evaluate(() => {
        const d = document.querySelector('[role="dialog"]');
        return !!d && d.contains(document.activeElement);
      });
      expect(inside).toBe(true);
    }

    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
    await expect(toggle).toBeFocused();
    await expect
      .poll(() => page.evaluate(() => getComputedStyle(document.body).overflow))
      .not.toBe("hidden");
  });
});
