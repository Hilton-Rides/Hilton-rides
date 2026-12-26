/**
 * Typography and button effects come from Design_System tokens
 * (premium-redesign Requirements 1.3, 1.4, 2.1, 2.4, 22.1, 22.4).
 *
 * jsdom does not apply stylesheets, so these checks read app/globals.css.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const css = readFileSync(path.resolve(__dirname, "globals.css"), "utf8");

/** Declarations of the first rule whose selector list starts with `selector`. */
function rule(selector: string): string {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = css.match(new RegExp(`(?:^|\\n)\\s*${escaped}\\s*\\{([^}]*)\\}`));
  expect(match, `rule ${selector}`).not.toBeNull();
  return match![1];
}

describe("Typography", () => {
  it("sets headings in the display face at weight 700", () => {
    const headings = css.match(/h1,\s*h2,\s*h3,\s*h4,\s*h5,\s*h6\s*\{([^}]*)\}/);
    expect(headings).not.toBeNull();
    expect(headings![1]).toContain("font-family: var(--font-display)");
    expect(headings![1]).toContain("font-weight: 700");
  });

  it("maps every heading level to a step of the type scale", () => {
    const steps = { h1: "4xl", h2: "3xl", h3: "2xl", h4: "xl", h5: "lg", h6: "base" };
    for (const [tag, step] of Object.entries(steps)) {
      expect(css).toMatch(
        new RegExp(`\\n\\s*${tag} \\{\\s*font-size: var\\(--text-${step}\\);`),
      );
    }
  });

  it("sets body text to 16px with a 1.6 line height in the sans face", () => {
    const body = rule("body");
    expect(body).toContain("font-family: var(--font-sans)");
    expect(body).toContain("font-size: 1rem");
    expect(body).toContain("line-height: 1.6");
  });
});

describe("Button effects", () => {
  it("fills primary buttons with the gold token and its foreground", () => {
    const primary = rule(".btn-primary");
    expect(primary).toContain("background-color: var(--accent-gold)");
    expect(primary).toContain("color: var(--accent-gold-foreground)");
    expect(primary).toContain("transition-duration: var(--dur-fast)");
    expect(primary).toContain("transition-timing-function: var(--ease)");
  });

  it("outlines secondary buttons with the gold token", () => {
    const secondary = rule(".btn-secondary");
    expect(secondary).toContain("border: 2px solid var(--accent-gold)");
    expect(secondary).toContain("color: var(--accent-gold)");
  });

  it("scales on hover and press without any hardcoded colour", () => {
    expect(rule(".btn-primary:hover")).toContain("transform: scale(1.02)");
    expect(rule(".btn-primary:active")).toContain("transform: scale(0.98)");
    expect(rule(".btn-primary:hover")).not.toMatch(/#[0-9a-f]{3,8}\b|rgba?\(/i);
  });

  it("draws the focus ring from the ring token", () => {
    expect(rule(".btn-primary:focus-visible")).toContain("outline: 3px solid var(--ring)");
  });

  it("removes hover and press scale under prefers-reduced-motion", () => {
    const reduced = css.slice(css.indexOf("@media (prefers-reduced-motion: reduce)"));
    expect(reduced).toMatch(/\.btn-primary:hover,[\s\S]*?transform: none;/);
    expect(reduced).toContain("--dur-fast: 0ms");
  });
});
