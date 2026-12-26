/**
 * Unit tests for the homepage first-load JS budget script (task 14.4).
 *
 * **Validates: Requirements 24.6**
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  checkBudgets,
  clientReferenceChunks,
  firstLoadScripts,
  layoutEntriesFor,
} from "./check-bundle-budget.mjs";

const pages = {
  "/layout": ["static/chunks/root-layout.js", "static/css/app.css"],
  "/not-found": ["static/chunks/not-found.js"],
  "/(customer)/layout": ["static/chunks/customer-layout.js"],
  "/(customer)/fleet/[slug]/page": ["static/chunks/shared.js", "static/chunks/details.js"],
  "/page": ["static/chunks/shared.js", "static/chunks/home.js", "static/chunks/polyfills.js"],
};

let dir: string | undefined;
afterEach(() => {
  if (dir) rmSync(dir, { recursive: true, force: true });
  dir = undefined;
});

/** A minimal `.next/` with the given chunk sizes and client reference chunks. */
function fakeBuild(chunks: Record<string, string>, referenced: string[]) {
  dir = mkdtempSync(join(tmpdir(), "budget-"));
  mkdirSync(join(dir, "static", "chunks"), { recursive: true });
  mkdirSync(join(dir, "server", "app"), { recursive: true });
  for (const [file, content] of Object.entries(chunks)) writeFileSync(join(dir, file), content);
  writeFileSync(
    join(dir, "app-build-manifest.json"),
    JSON.stringify({ pages: { "/layout": ["static/chunks/a.js"], "/page": ["static/chunks/b.js"] } }),
  );
  writeFileSync(join(dir, "build-manifest.json"), JSON.stringify({ polyfillFiles: [] }));
  const manifest = { clientModules: { "x.tsx#X": { chunks: [...referenced, "static/css/x.css"] } } };
  writeFileSync(
    join(dir, "server", "app", "page_client-reference-manifest.js"),
    `globalThis.__RSC_MANIFEST=(globalThis.__RSC_MANIFEST||{});globalThis.__RSC_MANIFEST["/page"]=${JSON.stringify(manifest)};`,
  );
  return dir;
}

/** Random-looking text that gzip cannot shrink much. */
function incompressible(bytes: number): string {
  let seed = 42;
  let out = "";
  while (out.length < bytes) {
    seed = (seed * 1103515245 + 12345) % 2 ** 31;
    out += String.fromCharCode(33 + (seed % 90));
  }
  return out;
}

describe("layoutEntriesFor", () => {
  it("lists the segment files that wrap a page, outermost first", () => {
    expect(layoutEntriesFor("/(customer)/fleet/[slug]/page", pages)).toEqual([
      "/layout",
      "/not-found",
      "/(customer)/layout",
    ]);
    expect(layoutEntriesFor("/page", pages)).toEqual(["/layout", "/not-found"]);
  });
});

describe("firstLoadScripts", () => {
  it("unions layout, page and client-reference chunks once each, without CSS or polyfills", () => {
    const files = firstLoadScripts("/page", { pages }, { polyfillFiles: ["static/chunks/polyfills.js"] }, [
      "static/chunks/customer-layout.js",
      "static/chunks/shared.js",
    ]);
    expect(files.sort()).toEqual(
      [
        "static/chunks/customer-layout.js",
        "static/chunks/home.js",
        "static/chunks/not-found.js",
        "static/chunks/root-layout.js",
        "static/chunks/shared.js",
      ].sort(),
    );
  });

  it("throws for an entry the build does not have", () => {
    expect(() => firstLoadScripts("/missing/page", { pages }, {})).toThrow(/not found/);
  });
});

describe("clientReferenceChunks and checkBudgets", () => {
  it("reads JS chunks from the client reference manifest", () => {
    const dist = fakeBuild({ "static/chunks/a.js": "a", "static/chunks/b.js": "b", "static/chunks/c.js": "c" }, [
      "static/chunks/c.js",
    ]);
    expect(clientReferenceChunks(dist, "/page")).toEqual(["static/chunks/c.js"]);
    expect(clientReferenceChunks(dist, "/other/page")).toEqual([]);
  });

  it("fails the budget when a chunk only listed in the client reference manifest pushes it over", () => {
    const dist = fakeBuild(
      {
        "static/chunks/a.js": incompressible(400),
        "static/chunks/b.js": incompressible(400),
        "static/chunks/c.js": incompressible(400),
      },
      ["static/chunks/c.js"],
    );
    const budget = (maxBytes: number) => [{ route: "/", entry: "/page", maxBytes }];
    const [over] = checkBudgets(dist, budget(900));
    expect(over.sizes.map((s: { file: string }) => s.file).sort()).toEqual([
      "static/chunks/a.js",
      "static/chunks/b.js",
      "static/chunks/c.js",
    ]);
    expect(over.total).toBeGreaterThan(900);
    expect(over.ok).toBe(false);
    expect(checkBudgets(dist, budget(over.total))[0].ok).toBe(true);
  });
});
