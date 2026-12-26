#!/usr/bin/env node
/**
 * Homepage first-load JavaScript budget (premium-redesign task 14.4).
 *
 * **Validates: Requirements 24.6**
 *
 * Reads the manifests that `next build` writes to `.next/` and adds up the
 * gzip size of every script a browser loads on the first visit to a route:
 * the client code of every segment on the route (layout, template, error,
 * loading and not-found files), the page entry, and every chunk that the
 * route's client reference manifest assigns to its client components (the
 * RSC payload makes the browser load those too, and webpack sometimes places
 * shared components in another route's chunk). Shared chunks are counted
 * once. Chunks fetched later on demand (dynamic imports, link prefetches) are
 * not part of the first load and are not counted. The "First Load JS" column printed by `next build` leaves out
 * the root layout's client components, so this script reads the manifests
 * directly instead of parsing that table.
 *
 * Polyfill chunks are excluded because they load only in browsers without ES
 * module support (`<script nomodule>`).
 *
 * Usage: `npm run build && npm run perf:budget`
 * Exits with code 1 when a route is over its budget or the build is missing.
 */
import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { runInNewContext } from "node:vm";
import { gzipSync } from "node:zlib";
import { pathToFileURL } from "node:url";

/** Budgets in bytes (1 KB = 1000 bytes, the unit `next build` reports). */
export const BUDGETS = [{ route: "/", entry: "/page", maxBytes: 250_000 }];

/** Segment files whose client code loads with every page below the segment. */
const SEGMENT_FILES = ["layout", "template", "error", "loading", "not-found"];

/**
 * Segment entries that wrap a page entry, outermost first:
 * "/(customer)/fleet/[slug]/page" -> ["/layout", "/error", "/not-found",
 * "/(customer)/layout", ...], keeping only entries the manifest has.
 */
export function layoutEntriesFor(pageEntry, manifestPages) {
  const segments = pageEntry.replace(/^\//, "").split("/").slice(0, -1);
  const entries = [];
  for (let i = 0; i <= segments.length; i++) {
    const prefix = segments.slice(0, i).join("/");
    for (const name of SEGMENT_FILES) {
      const key = prefix ? `/${prefix}/${name}` : `/${name}`;
      if (key in manifestPages) entries.push(key);
    }
  }
  return entries;
}

/**
 * JS chunks of every client component the route references, read from
 * `server/app{entry}_client-reference-manifest.js` (a script that assigns
 * `globalThis.__RSC_MANIFEST[entry]`). Returns [] when the file is missing.
 */
export function clientReferenceChunks(distDir, pageEntry) {
  const file = join(distDir, "server", "app", `${pageEntry}_client-reference-manifest.js`);
  if (!existsSync(file)) return [];
  const sandbox = { globalThis: {} };
  sandbox.globalThis = sandbox;
  runInNewContext(readFileSync(file, "utf8"), sandbox);
  const manifest = sandbox.__RSC_MANIFEST?.[pageEntry];
  const chunks = new Set();
  for (const mod of Object.values(manifest?.clientModules ?? {})) {
    for (const chunk of mod.chunks ?? []) if (chunk.endsWith(".js")) chunks.add(chunk);
  }
  return [...chunks];
}

/** Unique JS files loaded on first visit to `pageEntry`. */
export function firstLoadScripts(pageEntry, appBuildManifest, buildManifest, extraChunks = []) {
  const pages = appBuildManifest.pages ?? {};
  if (!(pageEntry in pages)) {
    throw new Error(`Entry ${pageEntry} not found in app-build-manifest.json`);
  }
  const polyfills = new Set(buildManifest?.polyfillFiles ?? []);
  const files = new Set();
  for (const entry of [...layoutEntriesFor(pageEntry, pages), pageEntry]) {
    for (const file of pages[entry]) {
      if (file.endsWith(".js") && !polyfills.has(file)) files.add(file);
    }
  }
  for (const file of extraChunks) if (!polyfills.has(file)) files.add(file);
  return [...files];
}

/** Gzip size per file and the total, in bytes. */
export function measureScripts(distDir, files) {
  const sizes = files.map((file) => ({
    file,
    // zlib's default level, the one `next start` (compress: true) serves with.
    bytes: gzipSync(readFileSync(join(distDir, file))).length,
  }));
  return { sizes, total: sizes.reduce((sum, s) => sum + s.bytes, 0) };
}

/** Checks every budget against the build in `distDir`. */
export function checkBudgets(distDir, budgets = BUDGETS) {
  const appBuildManifest = JSON.parse(
    readFileSync(join(distDir, "app-build-manifest.json"), "utf8"),
  );
  const buildManifestPath = join(distDir, "build-manifest.json");
  const buildManifest = existsSync(buildManifestPath)
    ? JSON.parse(readFileSync(buildManifestPath, "utf8"))
    : {};
  return budgets.map((budget) => {
    const files = firstLoadScripts(
      budget.entry,
      appBuildManifest,
      buildManifest,
      clientReferenceChunks(distDir, budget.entry),
    );
    const { sizes, total } = measureScripts(distDir, files);
    return { ...budget, sizes, total, ok: total <= budget.maxBytes };
  });
}

const kb = (bytes) => `${(bytes / 1000).toFixed(1)} kB`;

function main() {
  const distDir = resolve(process.cwd(), ".next");
  if (!existsSync(join(distDir, "app-build-manifest.json"))) {
    console.error("No production build found in .next/. Run `npm run build` first.");
    process.exit(1);
  }
  const results = checkBudgets(distDir);
  for (const r of results) {
    console.log(`${r.ok ? "PASS" : "FAIL"} ${r.route}: ${kb(r.total)} gzip of JS (budget ${kb(r.maxBytes)})`);
    if (!r.ok || process.argv.includes("--verbose")) {
      for (const s of [...r.sizes].sort((a, b) => b.bytes - a.bytes)) {
        console.log(`  ${kb(s.bytes).padStart(9)}  ${s.file}`);
      }
    }
  }
  if (results.some((r) => !r.ok)) process.exit(1);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) main();
