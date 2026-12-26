"use client";

/**
 * Chart colours from Design_System tokens (premium-redesign Requirement 21.7, 1.8).
 *
 * Chart.js paints on a canvas, and a canvas cannot resolve `var(--token)`,
 * so this hook reads the computed token values from `<html>` and reads them
 * again whenever the resolved theme changes.
 */

import { useEffect, useState } from "react";
import { useTheme } from "next-themes";

export interface ChartTokens {
  accentGold: string;
  accentBlue: string;
  textPrimary: string;
  textMuted: string;
  surfaceRaised: string;
  border: string;
}

const TOKEN_VARS: Record<keyof ChartTokens, string> = {
  accentGold: "--accent-gold",
  accentBlue: "--accent-blue",
  textPrimary: "--text-primary",
  textMuted: "--text-muted",
  surfaceRaised: "--surface-raised",
  border: "--border",
};

/** Empty strings make Chart.js fall back to its defaults until tokens load. */
const EMPTY_TOKENS: ChartTokens = {
  accentGold: "",
  accentBlue: "",
  textPrimary: "",
  textMuted: "",
  surfaceRaised: "",
  border: "",
};

export function readChartTokens(element: Element): ChartTokens {
  const style = getComputedStyle(element);
  const tokens = { ...EMPTY_TOKENS };
  for (const key of Object.keys(TOKEN_VARS) as (keyof ChartTokens)[]) {
    tokens[key] = style.getPropertyValue(TOKEN_VARS[key]).trim();
  }
  return tokens;
}

/**
 * Returns `color` at the given opacity. Hex tokens become `rgba()`; any other
 * CSS colour is mixed with `transparent`. Returns "" for an empty colour.
 */
export function withAlpha(color: string, alpha: number): string {
  if (!color) return "";
  const hex = color.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (hex) {
    const digits =
      hex[1].length === 3
        ? hex[1]
            .split("")
            .map((d) => d + d)
            .join("")
        : hex[1];
    const r = parseInt(digits.slice(0, 2), 16);
    const g = parseInt(digits.slice(2, 4), 16);
    const b = parseInt(digits.slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }
  return `color-mix(in srgb, ${color} ${Math.round(alpha * 100)}%, transparent)`;
}

export function useChartTokens(): ChartTokens {
  const { resolvedTheme } = useTheme();
  const [tokens, setTokens] = useState<ChartTokens>(EMPTY_TOKENS);

  useEffect(() => {
    setTokens(readChartTokens(document.documentElement));
  }, [resolvedTheme]);

  return tokens;
}
