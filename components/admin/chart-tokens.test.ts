import { describe, expect, it } from "vitest";
import { readChartTokens, withAlpha } from "./chart-tokens";

describe("withAlpha", () => {
  it("converts a 6-digit hex token to rgba", () => {
    expect(withAlpha("#85630f", 0.1)).toBe("rgba(133, 99, 15, 0.1)");
  });

  it("expands a 3-digit hex token", () => {
    expect(withAlpha("#fff", 0.5)).toBe("rgba(255, 255, 255, 0.5)");
  });

  it("mixes non-hex colours with transparent", () => {
    expect(withAlpha("rgba(26, 26, 26, 0.12)", 0.3)).toBe(
      "color-mix(in srgb, rgba(26, 26, 26, 0.12) 30%, transparent)",
    );
  });

  it("returns an empty string before tokens are loaded", () => {
    expect(withAlpha("", 0.9)).toBe("");
  });
});

describe("readChartTokens", () => {
  it("reads every chart colour from the element's CSS custom properties", () => {
    const el = document.createElement("div");
    el.style.setProperty("--accent-gold", " #d4af37 ");
    el.style.setProperty("--accent-blue", "#5bb7f0");
    el.style.setProperty("--text-primary", "#f2efe6");
    el.style.setProperty("--text-muted", "#b8b4aa");
    el.style.setProperty("--surface-raised", "#1c1c1e");
    el.style.setProperty("--border", "rgba(242, 239, 230, 0.14)");
    document.body.appendChild(el);

    expect(readChartTokens(el)).toEqual({
      accentGold: "#d4af37",
      accentBlue: "#5bb7f0",
      textPrimary: "#f2efe6",
      textMuted: "#b8b4aa",
      surfaceRaised: "#1c1c1e",
      border: "rgba(242, 239, 230, 0.14)",
    });

    el.remove();
  });
});
