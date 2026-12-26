/**
 * Admin_Shell token coverage (premium-redesign Requirements 21.7, 1.8, 4.4).
 *
 * Scans the admin route group and admin components for hardcoded colours
 * and legacy palette classes, and checks the status badge tones are built
 * from Design_System token pairs only.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  LOYALTY_TIER_TONE,
  PRIORITY_TONE,
  STATUS_TONE,
} from "./status-tone";

const ROOT = path.resolve(__dirname, "../..");
const ADMIN_DIRS = [
  path.join(ROOT, "app", "(admin)"),
  path.join(ROOT, "components", "admin"),
];

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) return sourceFiles(full);
    return /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) ? [full] : [];
  });
}

const PALETTE =
  "(?:gray|slate|zinc|neutral|stone|red|green|blue|yellow|amber|orange|purple|indigo|emerald|teal|cyan|pink|rose|lime|sky|violet|fuchsia)";

const FORBIDDEN: [string, RegExp][] = [
  ["hex colour", /#[0-9a-f]{3,8}\b/i],
  ["literal rgb()/rgba() colour", /\brgba?\(\s*\d/],
  ["legacy luxury-* class", /\bluxury-(?:black|gold|cream)\b/],
  ["glass surface class", /\bglass(?:-dark|-card)?\b(?=[\s"`])/],
  ["black/white utility", /\b(?:text|bg|border)-(?:black|white)\b/],
  [
    "Tailwind palette colour",
    new RegExp(`\\b(?:text|bg|border|ring|divide|fill|stroke)-${PALETTE}-\\d{2,3}\\b`),
  ],
];

describe("Admin_Shell uses Design_System tokens", () => {
  const files = ADMIN_DIRS.flatMap(sourceFiles);

  it("finds the admin sources", () => {
    expect(files.length).toBeGreaterThan(20);
  });

  it.each(FORBIDDEN)("contains no %s", (_label, pattern) => {
    const offenders = files.flatMap((file) =>
      readFileSync(file, "utf8")
        .split(/\r?\n/)
        .map((line, i) => ({ line, i }))
        // Comment lines may name colours when documenting tokens.
        .filter(({ line }) => !/^\s*(?:\*|\/\/|\/\*)/.test(line))
        .filter(({ line }) => pattern.test(line))
        .map(({ i }) => `${path.relative(ROOT, file)}:${i + 1}`),
    );
    expect(offenders).toEqual([]);
  });
});

describe("admin badge tones", () => {
  const tones = [
    ...Object.values(STATUS_TONE),
    ...Object.values(LOYALTY_TIER_TONE),
    ...Object.values(PRIORITY_TONE),
  ];

  it("pair every solid fill with its foreground token", () => {
    for (const tone of tones) {
      if (tone.includes("bg-accent-gold ")) {
        expect(tone).toContain("text-accent-gold-foreground");
      }
      if (tone.includes("bg-destructive ")) {
        expect(tone).toContain("text-destructive-foreground");
      }
      if (/\bbg-success\b(?!\/)/.test(tone)) {
        expect(tone).toContain("text-success-foreground");
      }
      if (/\bbg-warning\b(?!\/)/.test(tone)) {
        expect(tone).toContain("text-warning-foreground");
      }
      if (/bg-(?:brown|surface-inverse)\b/.test(tone)) {
        expect(tone).toContain("text-text-on-inverse");
      }
    }
  });

  it("never put accent text on a tinted fill of the same accent", () => {
    for (const tone of tones) {
      expect(tone).not.toMatch(/bg-accent-(?:gold|blue)\/\d+/);
      expect(tone).not.toMatch(/bg-destructive\/\d+/);
    }
  });
});
