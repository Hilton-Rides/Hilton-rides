/**
 * Premium-redesign smoke suite (task 14.5).
 *
 * Applies the pure rules in `scan-rules.ts` to every non-test source file
 * under `app/` and `components/`, and checks `package.json` against the
 * committed runtime-dependency snapshot.
 *
 * Requirements: 1.8, 10.10, 14.9, 14.10, 23.2, 23.3, 23.4, 23.5, 23.6, 24.2, 24.7
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import packageJson from "../../package.json";
import snapshot from "./runtime-dependencies.snapshot.json";
import {
  type AllowEntry,
  type Violation,
  ROOT_LAYOUT,
  findDateFnsFormat,
  findDependencyViolations,
  findEmojiIcons,
  findHardcodedColours,
  findHardcodedVehicleRecords,
  findRenderTimeHazards,
  findSuppressHydrationWarning,
} from "./scan-rules";

const ROOT = path.resolve(__dirname, "../..");
const SCAN_DIRS = ["app", "components"];

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) {
      return name === "__tests__" || name === "node_modules" ? [] : sourceFiles(full);
    }
    return /\.tsx?$/.test(name) && !/\.(?:test|spec)\.tsx?$/.test(name) ? [full] : [];
  });
}

const files = SCAN_DIRS.flatMap((d) => sourceFiles(path.join(ROOT, d))).map((full) => ({
  file: path.relative(ROOT, full).split(path.sep).join("/"),
  src: readFileSync(full, "utf8"),
}));

/**
 * The Google Maps marker icons are SVG data URLs handed to the Maps API,
 * which cannot read CSS custom properties, so they carry brand gold/black
 * literally. Allowed by exact file and the two `<svg ... fill=...>` lines only.
 */
const COLOUR_ALLOW: AllowEntry[] = [
  {
    file: "components/customer/gps-tracker.tsx",
    linePattern: /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" width="32" height="32" viewBox="0 0 24 24" fill="#D4AF37">$/,
  },
  {
    file: "components/customer/gps-tracker.tsx",
    linePattern:
      /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" width="40" height="40" viewBox="0 0 24 24" fill="#000000" stroke="#D4AF37" stroke-width="2">$/,
  },
];

const format = (v: Violation[]) => v.map((x) => `${x.file}:${x.line} [${x.rule}] ${x.text}`);

describe("redesign smoke: source scan", () => {
  it("finds the app and component sources", () => {
    expect(files.length).toBeGreaterThan(100);
    expect(files.some((f) => f.file === ROOT_LAYOUT)).toBe(true);
  });

  it("contains no hardcoded colours outside the token definitions (Req 1.8)", () => {
    expect(format(files.flatMap((f) => findHardcodedColours(f.file, f.src, COLOUR_ALLOW)))).toEqual([]);
  });

  it("keeps the gps-tracker colour allow-list in use", () => {
    const gps = files.find((f) => f.file === "components/customer/gps-tracker.tsx");
    expect(gps).toBeDefined();
    // Without the allow-list both marker lines are reported; a stale entry
    // (lines removed or changed) would make this fail so it can be dropped.
    expect(findHardcodedColours(gps!.file, gps!.src).length).toBeGreaterThan(0);
    for (const entry of COLOUR_ALLOW) {
      expect(gps!.src.split(/\r?\n/).some((l) => entry.linePattern.test(l.trim()))).toBe(true);
    }
  });

  it("contains no hardcoded vehicle records (Req 14.9)", () => {
    expect(format(files.flatMap((f) => findHardcodedVehicleRecords(f.file, f.src)))).toEqual([]);
  });

  it("uses no emoji or pictographs as icons (Req 14.10)", () => {
    expect(format(files.flatMap((f) => findEmojiIcons(f.file, f.src)))).toEqual([]);
  });

  it("uses suppressHydrationWarning only on <html> in app/layout.tsx (Req 23.6)", () => {
    expect(format(files.flatMap((f) => findSuppressHydrationWarning(f.file, f.src)))).toEqual([]);
    const layout = files.find((f) => f.file === ROOT_LAYOUT)!;
    expect(layout.src).toMatch(/<html[^>]*\bsuppressHydrationWarning\b/);
  });

  it("reads no browser API, random value or current time during render (Req 23.3-23.5)", () => {
    expect(format(files.flatMap((f) => findRenderTimeHazards(f.file, f.src)))).toEqual([]);
  });

  it("formats dates with lib/format/locale, not date-fns format() (Req 23.2)", () => {
    expect(format(files.flatMap((f) => findDateFnsFormat(f.file, f.src)))).toEqual([]);
  });
});

describe("redesign smoke: dependencies (Req 24.7, 10.10)", () => {
  it("adds no runtime or carousel dependency beyond the snapshot", () => {
    expect(findDependencyViolations(packageJson, snapshot.dependencies)).toEqual([]);
  });

  it("keeps Swiper as the carousel library", () => {
    expect(Object.keys(packageJson.dependencies)).toContain("swiper");
  });
});
