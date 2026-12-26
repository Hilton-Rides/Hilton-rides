"use client";

import { ThemeProvider as NextThemesProvider } from "next-themes";
import { type ThemeProviderProps } from "next-themes";

/**
 * Application theme provider (Requirements 3.1 to 3.7, 23.6).
 *
 * - Follows the operating-system colour scheme until the visitor chooses
 *   (`defaultTheme="system"`, `enableSystem`), and tracks OS changes while the
 *   preference is `system`.
 * - Persists the choice under `hilton-rides-theme`.
 * - next-themes injects a pre-paint script that sets the `dark` or `light`
 *   class and `color-scheme` on <html>, so the theme resolves before first
 *   paint. `suppressHydrationWarning` lives only on <html> in app/layout.tsx.
 * - `disableTransitionOnChange` is intentionally not set. Colour transitions
 *   come from the --dur and --ease tokens in app/globals.css, and the
 *   prefers-reduced-motion rule there zeroes them.
 *
 * Any prop can still be overridden by the caller.
 */
export function ThemeProvider({ children, ...props }: ThemeProviderProps) {
  return (
    <NextThemesProvider
      attribute="class"
      defaultTheme="system"
      enableSystem
      storageKey="hilton-rides-theme"
      {...props}
    >
      {children}
    </NextThemesProvider>
  );
}
