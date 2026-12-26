/**
 * Read-only safeguards shared by the premium-redesign Playwright sweeps
 * (task 14.2 accessibility sweep, task 14.3 layout sweep).
 */
import { expect, type Page } from "@playwright/test";

/**
 * Aborts every request that could write data. Returns the blocked writes that
 * targeted the app or Supabase; writes injected by local software (for example
 * an antivirus page script) are aborted too but not reported.
 *
 * When `allowedActions` is given, Server Actions the page calls on its own
 * during load are let through and recorded there. On /booking/{id} this is
 * the read-only getPublicBusyIntervals (lib/actions/availability.ts).
 */
export async function blockWrites(
  page: Page,
  baseURL: string,
  allowedActions?: string[],
): Promise<string[]> {
  const appHost = new URL(baseURL).host;
  const blocked: string[] = [];
  await page.route("**/*", async (route) => {
    const request = route.request();
    const method = request.method();
    if (method === "GET" || method === "HEAD" || method === "OPTIONS") return route.fallback();
    const host = new URL(request.url()).host;
    const action = await request.headerValue("next-action");
    if (allowedActions && host === appHost && action) {
      allowedActions.push(`${method} ${new URL(request.url()).pathname} (Server Action ${action.slice(0, 10)})`);
      return route.fallback();
    }
    if (host === appHost || host.endsWith(".supabase.co")) blocked.push(`${method} ${request.url()}`);
    return route.abort();
  });
  return blocked;
}

/** Waits for the cookie banner's entrance fade to finish, so measurements see its final state. */
export async function settleCookieBanner(page: Page) {
  const heading = page.getByRole("heading", { name: "We Value Your Privacy" });
  await heading.waitFor({ state: "visible", timeout: 3_000 }).catch(() => {});
  if (!(await heading.count())) return;
  await expect
    .poll(() =>
      heading.evaluate((el) => {
        for (let n: Element | null = el; n; n = n.parentElement)
          if (getComputedStyle(n).opacity !== "1" || getComputedStyle(n).transform !== "none") return false;
        return true;
      }),
    )
    .toBe(true);
}
