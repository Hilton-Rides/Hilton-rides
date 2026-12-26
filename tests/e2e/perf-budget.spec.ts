/**
 * Premium-redesign task 14.4: performance budgets on the homepage, the
 * Fleet_Page and a Vehicle_Details_Page.
 *
 * Requirements: 24.5 (LCP <= 2.5 s, CLS <= 0.1, TBT <= 300 ms under mobile
 * emulation with slow 4G) and 24.6 (homepage first-load JS <= 250 KB
 * compressed).
 *
 * Method (Lighthouse and @lhci/cli are not installed and no dependency may be
 * added, so this approximates Lighthouse's mobile run with DevTools-protocol
 * throttling in the installed Edge):
 *   - Mobile emulation: 412 x 823 viewport, DPR 1.75, touch, mobile Chrome
 *     user agent (Lighthouse's Moto G Power profile).
 *   - Network: Lighthouse's "slow 4G" values as applied by DevTools
 *     throttling: 562.5 ms RTT, 1474.56 Kbps down, 675 Kbps up
 *     (`Network.emulateNetworkConditions`), HTTP cache disabled.
 *   - CPU: 4x slowdown (`Emulation.setCPUThrottlingRate`).
 *   - Each page is loaded cold in a new context `RUNS` times; the median of
 *     each metric is compared with the budget.
 *   - LCP: last `largest-contentful-paint` entry before the page is left.
 *   - CLS: largest session window of `layout-shift` entries without recent
 *     input (1 s gap, 5 s cap), as the web-vitals definition.
 *   - TBT: sum of (duration - 50 ms) over `longtask` entries that start after
 *     First Contentful Paint, up to network idle plus a 3 s quiet period.
 *     Lighthouse stops at Time to Interactive, so this can only over-count.
 *   - Homepage JS: compressed body bytes on the wire (`encodedDataLength`
 *     minus response headers) of every Script response that finishes before
 *     the window `load` event, the same scope as `scripts/check-bundle-budget.mjs`.
 *     Header bytes and the total at network idle (which adds chunks fetched
 *     after load, e.g. the navbar motion features) are reported, not
 *     budgeted. Only scripts from the app origin count; scripts injected by
 *     local antivirus software (`INJECTED_SCRIPT_PATTERNS`) are blocked.
 *
 * Known limits of this method:
 *   - Lighthouse's default is simulated throttling (Lantern), which replays an
 *     unthrottled trace through a network model. DevTools throttling shapes
 *     every request on one shared link, so its LCP and TBT are usually higher.
 *   - The 4x CPU slowdown is not calibrated to this machine's speed
 *     (Lighthouse's benchmarkIndex), so TBT depends on the test machine.
 *   - Under mobile emulation the preload scanner evaluates `imagesizes` /
 *     `sizes` against the 980 px default layout width before the viewport meta
 *     applies, so a `100vw` hero image is fetched twice (a large and the right
 *     candidate). Lighthouse uses the same emulation.
 *   - Software that rewrites HTML on the test machine (for example antivirus
 *     web scanning) can strip the gzip encoding of the document. Run with
 *     PERF_VERBOSE=1 to print the document's content-encoding and timings.
 *
 * Read-only: the pages are only loaded, never clicked; any non-GET request
 * to the app or Supabase fails the test.
 *
 * Run against a production server on port 3000, for example
 * `npx next build && npx next start -p 3000`, then:
 *   npx playwright test tests/e2e/perf-budget.spec.ts --project=msedge --workers=1
 */
import { expect, test, type Browser, type TestInfo } from "@playwright/test";
import { discover } from "./helpers/routes";

const RUNS = 3;
const QUIET_MS = 3_000;

export const BUDGET = { lcpMs: 2_500, cls: 0.1, tbtMs: 300, homeJsBytes: 250_000 };

/** Lighthouse mobile slow-4G as applied by DevTools throttling. */
const SLOW_4G = {
  offline: false,
  latency: 150 * 3.75,
  downloadThroughput: (1.6 * 1024 * 1024 * 0.9) / 8,
  uploadThroughput: (750 * 1024 * 0.9) / 8,
};
const CPU_SLOWDOWN = 4;

/** Scripts injected by software on the test machine, blocked so they do not skew the numbers. */
const INJECTED_SCRIPT_PATTERNS = ["*kaspersky-labs.com*"];

const MOBILE = {
  viewport: { width: 412, height: 823 },
  deviceScaleFactor: 1.75,
  isMobile: true,
  hasTouch: true,
  userAgent:
    "Mozilla/5.0 (Linux; Android 11; moto g power (2022)) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36",
};

type Sample = {
  lcpMs: number;
  cls: number;
  tbtMs: number;
  jsBytes: number;
  /** Compressed script bodies that finished before the window `load` event (the budgeted number). */
  jsAtLoadBytes: number;
  /** Response header bytes of those scripts. */
  jsAtLoadHeaderBytes: number;
  /** Compressed body bytes (`bytes`) and response header bytes per script. */
  scripts: { url: string; bytes: number; headerBytes: number; afterLoad: boolean }[];
  lcpElement: string;
};

// Run with --workers=1 so measurements do not compete for the CPU.
test.describe.configure({ mode: "default", timeout: 300_000 });
test.use({ video: "off", trace: "off" });
if (process.env.PW_CHROMIUM_PATH) {
  test.use({ launchOptions: { executablePath: process.env.PW_CHROMIUM_PATH } });
}

/** Observers registered before any page script runs. */
function installObservers() {
  const w = window as unknown as { __perf: { lcp: number; lcpEl: string; cls: number; fcp: number; tasks: [number, number][] } };
  w.__perf = { lcp: 0, lcpEl: "", cls: 0, fcp: 0, tasks: [] };
  const describe = (el: Element | null | undefined) =>
    el ? `${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ""}${el.getAttribute("alt") ? `[alt="${el.getAttribute("alt")}"]` : ""}` : "";
  new PerformanceObserver((list) => {
    for (const e of list.getEntries() as (PerformanceEntry & { element?: Element })[]) {
      w.__perf.lcp = e.startTime;
      w.__perf.lcpEl = describe(e.element);
    }
  }).observe({ type: "largest-contentful-paint", buffered: true });
  let session = 0;
  let first = 0;
  let last = 0;
  new PerformanceObserver((list) => {
    for (const e of list.getEntries() as (PerformanceEntry & { value: number; hadRecentInput: boolean })[]) {
      if (e.hadRecentInput) continue;
      if (session && e.startTime - last < 1000 && e.startTime - first < 5000) {
        session += e.value;
      } else {
        session = e.value;
        first = e.startTime;
      }
      last = e.startTime;
      w.__perf.cls = Math.max(w.__perf.cls, session);
    }
  }).observe({ type: "layout-shift", buffered: true });
  new PerformanceObserver((list) => {
    for (const e of list.getEntries()) if (e.name === "first-contentful-paint") w.__perf.fcp = e.startTime;
  }).observe({ type: "paint", buffered: true });
  new PerformanceObserver((list) => {
    for (const e of list.getEntries()) w.__perf.tasks.push([e.startTime, e.duration]);
  }).observe({ type: "longtask", buffered: true });
}

async function measure(browser: Browser, baseURL: string, path: string): Promise<Sample> {
  const context = await browser.newContext({ ...MOBILE, baseURL });
  const page = await context.newPage();
  const appHost = new URL(baseURL).host;
  const writes: string[] = [];
  page.on("request", (request) => {
    const host = new URL(request.url()).host;
    if (!["GET", "HEAD", "OPTIONS"].includes(request.method()) && (host === appHost || host.endsWith(".supabase.co"))) {
      writes.push(`${request.method()} ${request.url()}`);
    }
  });
  await page.addInitScript(installObservers);

  const cdp = await context.newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
  // Local antivirus (Kaspersky) injects a ~190 kB script into every page; it is not part of the site.
  await cdp.send("Network.setBlockedURLs", { urls: INJECTED_SCRIPT_PATTERNS });
  await cdp.send("Network.emulateNetworkConditions", SLOW_4G);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: CPU_SLOWDOWN });
  const scriptUrls = new Map<string, { url: string; headerBytes: number }>();
  const scripts: Sample["scripts"] = [];
  let loaded = false;
  cdp.on("Network.responseReceived", (e) => {
    // Only the site's own scripts count towards the budget.
    if (e.type === "Script" && new URL(e.response.url).host === appHost) {
      // At this point encodedDataLength is the size of the response headers.
      scriptUrls.set(e.requestId, { url: e.response.url, headerBytes: e.response.encodedDataLength });
    }
  });
  cdp.on("Network.loadingFinished", (e) => {
    const script = scriptUrls.get(e.requestId);
    if (!script) return;
    scripts.push({
      url: script.url,
      bytes: e.encodedDataLength - script.headerBytes,
      headerBytes: script.headerBytes,
      afterLoad: loaded,
    });
  });
  page.on("load", () => {
    loaded = true;
  });

  const response = await page.goto(path, { waitUntil: "load", timeout: 120_000 });
  if (process.env.PERF_VERBOSE) {
    const headers = (await response?.allHeaders()) ?? {};
    const request = response?.request();
    const sent = request ? await request.allHeaders() : {};
    console.log(`document content-encoding=${headers["content-encoding"] ?? "none"} accept-encoding=${sent["accept-encoding"] ?? "none"}`);
  }
  expect(response?.status(), `status of ${path}`).toBeLessThan(400);
  await page.waitForLoadState("networkidle", { timeout: 120_000 }).catch(() => {});
  await page.waitForTimeout(QUIET_MS);

  const perf = await page.evaluate(() => (window as unknown as { __perf: { lcp: number; lcpEl: string; cls: number; fcp: number; tasks: [number, number][] } }).__perf);
  if (process.env.PERF_VERBOSE) {
    const timing = await page.evaluate(() => {
      const nav = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming;
      const res = (performance.getEntriesByType("resource") as PerformanceResourceTiming[])
        .filter((r) => r.initiatorType === "img" || r.initiatorType === "link" || r.initiatorType === "css")
        .map((r) => `${r.initiatorType} ${Math.round(r.startTime)}-${Math.round(r.responseEnd)} ${r.transferSize}B ${r.name.match(/\/(\d+px)-[^/]*$/)?.[1] ?? ""} ${r.name.slice(-60)}`);
      return { ttfb: nav.responseStart, htmlEnd: nav.responseEnd, html: nav.transferSize, dcl: nav.domContentLoadedEventEnd, load: nav.loadEventEnd, res };
    });
    console.log(JSON.stringify({ fcp: perf.fcp, lcp: perf.lcp, tasks: perf.tasks.map(([s, d]) => `${Math.round(s)}+${Math.round(d)}`), ...timing }, null, 1));
  }
  const tbtMs = perf.tasks
    .filter(([start]) => start >= perf.fcp)
    .reduce((sum, [, duration]) => sum + Math.max(0, duration - 50), 0);
  await context.close();
  expect(writes, "write requests while loading").toEqual([]);
  const sum = (list: Sample["scripts"]) => list.reduce((total, s) => total + s.bytes, 0);
  return {
    lcpMs: perf.lcp,
    cls: perf.cls,
    tbtMs,
    jsBytes: sum(scripts),
    jsAtLoadBytes: sum(scripts.filter((s) => !s.afterLoad)),
    jsAtLoadHeaderBytes: scripts.filter((s) => !s.afterLoad).reduce((total, s) => total + s.headerBytes, 0),
    scripts,
    lcpElement: perf.lcpEl,
  };
}

const median = (values: number[]) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];

function report(testInfo: TestInfo, name: string, samples: Sample[]) {
  const m = {
    lcpMs: median(samples.map((s) => s.lcpMs)),
    cls: median(samples.map((s) => s.cls)),
    tbtMs: median(samples.map((s) => s.tbtMs)),
    jsBytes: median(samples.map((s) => s.jsBytes)),
    jsAtLoadBytes: median(samples.map((s) => s.jsAtLoadBytes)),
    jsAtLoadHeaderBytes: median(samples.map((s) => s.jsAtLoadHeaderBytes)),
  };
  const line =
    `${name}: LCP ${Math.round(m.lcpMs)} ms, CLS ${m.cls.toFixed(3)}, TBT ${Math.round(m.tbtMs)} ms, ` +
    `JS ${(m.jsAtLoadBytes / 1000).toFixed(1)} kB by load + ${(m.jsAtLoadHeaderBytes / 1000).toFixed(1)} kB headers, ` +
    `${(m.jsBytes / 1000).toFixed(1)} kB by network idle (median of ${samples.length}; LCP element ${samples[0].lcpElement || "n/a"})`;
  console.log(line);
  if (process.env.PERF_VERBOSE) {
    for (const s of [...samples[0].scripts].sort((a, b) => b.bytes - a.bytes)) {
      console.log(`  ${(s.bytes / 1000).toFixed(1).padStart(7)} kB ${s.afterLoad ? "after load " : "before load"} ${s.url.slice(0, 120)}`);
    }
  }
  testInfo.annotations.push({ type: "perf", description: line });
  return m;
}

const PAGES: { name: string; path: (slug: string) => string; js?: boolean }[] = [
  { name: "homepage", path: () => "/", js: true },
  { name: "fleet page", path: () => "/vehicles" },
  { name: "vehicle details", path: (slug) => `/fleet/${encodeURIComponent(slug)}` },
];

for (const target of PAGES) {
  test(`${target.name} meets the mobile slow-4G budgets`, async ({ browser, playwright, baseURL }, testInfo) => {
    const base = baseURL ?? "http://localhost:3000";
    const { slug } = await discover(playwright, base);
    const path = target.path(slug);
    // One unthrottled warm-up so server-side caches do not count against the first run.
    const warm = await playwright.request.newContext({ baseURL: base });
    await warm.get(path);
    await warm.dispose();

    const samples: Sample[] = [];
    for (let i = 0; i < RUNS; i++) samples.push(await measure(browser, base, path));
    const m = report(testInfo, target.name, samples);

    expect.soft(m.lcpMs, "LCP (ms)").toBeLessThanOrEqual(BUDGET.lcpMs);
    expect.soft(m.cls, "CLS").toBeLessThanOrEqual(BUDGET.cls);
    expect.soft(m.tbtMs, "TBT (ms)").toBeLessThanOrEqual(BUDGET.tbtMs);
    if (target.js) {
      expect.soft(m.jsAtLoadBytes, "first-load JS (compressed bytes before load)").toBeLessThanOrEqual(BUDGET.homeJsBytes);
    }
  });
}
