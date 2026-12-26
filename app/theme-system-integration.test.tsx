/**
 * Theme System and Design_System token integration
 * (premium-redesign Requirements 1.1, 1.2, 1.6, 1.8, 3.2).
 *
 * The legacy luxury-black/gold/cream palette is gone; every colour is a
 * semantic token with a light value in :root and a dark value in .dark.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import RootLayout from "./layout";

const ROOT = path.resolve(__dirname, "..");
const css = readFileSync(path.join(ROOT, "app", "globals.css"), "utf8");
const tailwindConfig = readFileSync(path.join(ROOT, "tailwind.config.ts"), "utf8");

/** Custom properties declared directly in the first `selector {` block. */
function tokenBlock(selector: string): Map<string, string> {
  const start = css.search(new RegExp(`^${selector.replace(".", "\\.")} \\{`, "m"));
  expect(start).toBeGreaterThanOrEqual(0);
  const body = css.slice(css.indexOf("{", start) + 1, css.indexOf("\n}", start));
  const tokens = new Map<string, string>();
  for (const m of body.matchAll(/^\s*(--[\w-]+):\s*([^;]+);/gm)) {
    tokens.set(m[1], m[2].trim().toLowerCase());
  }
  return tokens;
}

const SEMANTIC_TOKENS = [
  "--surface",
  "--surface-raised",
  "--surface-muted",
  "--surface-inverse",
  "--text-primary",
  "--text-muted",
  "--text-on-inverse",
  "--accent-gold",
  "--accent-gold-foreground",
  "--accent-blue",
  "--success",
  "--success-foreground",
  "--warning",
  "--warning-foreground",
  "--brown",
  "--border",
  "--ring",
  "--dur-fast",
  "--dur",
  "--dur-slow",
  "--ease",
];

describe("Theme System Integration Tests", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("renders the root layout content inside the theme provider", () => {
    render(
      <RootLayout>
        <div data-testid="content">Test Content</div>
      </RootLayout>,
    );
    expect(screen.getByTestId("content")).toBeTruthy();
  });

  it("renders the root layout with a lang attribute", () => {
    const { container } = render(
      <RootLayout>
        <div>Test Content</div>
      </RootLayout>,
    );
    const html = container.closest("html");
    expect(html?.getAttribute("lang")).toBe("en");
  });

  it("does not write theme state under any key other than hilton-rides-theme", () => {
    render(
      <RootLayout>
        <div>Test Content</div>
      </RootLayout>,
    );
    expect(localStorage.getItem("theme")).toBeNull();
    expect(localStorage.getItem("next-themes")).toBeNull();
  });
});

describe("Design_System tokens", () => {
  const light = tokenBlock(":root");
  const dark = tokenBlock(".dark");

  it.each(SEMANTIC_TOKENS)("defines %s in both the light and the dark theme", (token) => {
    expect(light.has(token)).toBe(true);
    expect(dark.has(token)).toBe(true);
  });

  it("uses Ivory for the light page surface and Charcoal for the dark one (1.6)", () => {
    expect(light.get("--surface")).toBe("#f7f4ec");
    expect(dark.get("--surface")).toBe("#121212");
  });

  it("keeps fixed-dark sections on the same Deep Black surface in both themes", () => {
    expect(light.get("--surface-inverse")).toBe(dark.get("--surface-inverse"));
  });

  it("drives the shadcn aliases from the semantic tokens", () => {
    expect(light.get("--background")).toBe("var(--surface)");
    expect(light.get("--foreground")).toBe("var(--text-primary)");
    expect(light.get("--primary")).toBe("var(--accent-gold)");
    expect(light.get("--ring")).toBe("var(--accent-blue)");
  });

  it("no longer defines the legacy luxury-* palette or glass utilities", () => {
    for (const source of [css, tailwindConfig]) {
      expect(source).not.toMatch(/luxury-(?:black|gold|cream)|luxury:\s*\{/);
      expect(source).not.toMatch(/\.glass(?:-dark|-card|-hover)?\b/);
    }
  });

  it("mirrors the semantic colours in tailwind.config.ts as CSS variables", () => {
    for (const token of [
      "--surface",
      "--text-primary",
      "--accent-gold",
      "--accent-blue",
      "--success",
      "--success-foreground",
      "--warning",
      "--warning-foreground",
      "--brown",
    ]) {
      expect(tailwindConfig).toContain(`var(${token})`);
    }
  });

  it("exposes the status tokens as Tailwind v4 theme colours", () => {
    for (const token of ["success", "success-foreground", "warning", "warning-foreground"]) {
      expect(css).toContain(`--color-${token}: var(--${token});`);
    }
  });
});

/** WCAG 2.x relative luminance of a `#rrggbb` colour. */
function luminance(rgb: number[]): number {
  const [r, g, b] = rgb.map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
const rgbOf = (hex: string) => {
  expect(hex).toMatch(/^#[0-9a-f]{6}$/);
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
};
const contrast = (a: number[], b: number[]) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};
/** `fg` at `alpha` over `bg`, as Tailwind's `bg-token/10` renders it. */
const tint = (fg: number[], bg: number[], alpha: number) =>
  fg.map((c, i) => c * alpha + bg[i] * (1 - alpha));

describe("status token contrast (Requirement 1.7)", () => {
  const SURFACES = ["--surface", "--surface-raised", "--surface-muted"];
  const themes = { light: tokenBlock(":root"), dark: tokenBlock(".dark") };

  describe.each(Object.entries(themes))("%s theme", (_name, tokens) => {
    it.each(["--success", "--warning", "--destructive"])(
      "%s text reaches 4.5:1 on every surface and on its 10% tint over them",
      (token) => {
        const colour = rgbOf(tokens.get(token)!);
        for (const surface of SURFACES) {
          const bg = rgbOf(tokens.get(surface)!);
          expect(contrast(colour, bg)).toBeGreaterThanOrEqual(4.5);
          expect(contrast(colour, tint(colour, bg, 0.1))).toBeGreaterThanOrEqual(4.5);
        }
      },
    );

    it.each(["--success", "--warning", "--destructive"])("%s-foreground reaches 4.5:1 on the solid fill", (token) => {
      const fill = rgbOf(tokens.get(token)!);
      const fg = rgbOf(tokens.get(`${token}-foreground`)!);
      expect(contrast(fg, fill)).toBeGreaterThanOrEqual(4.5);
    });
  });
});
