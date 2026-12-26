import type { Config } from "tailwindcss";

/*
 * Tailwind CSS 4 reads its theme from the `@theme` blocks in app/globals.css.
 * This file mirrors the same semantic tokens for tooling that still reads
 * tailwind.config.ts (shadcn CLI, editor plugins). Every colour here points at
 * a runtime CSS custom property that has a light value in :root and a dark
 * value in .dark. Keep it in sync with app/globals.css.
 */
const config: Config = {
  darkMode: "class",
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        // Semantic design tokens
        surface: {
          DEFAULT: "var(--surface)",
          raised: "var(--surface-raised)",
          muted: "var(--surface-muted)",
          inverse: "var(--surface-inverse)",
        },
        "text-primary": "var(--text-primary)",
        "text-muted": "var(--text-muted)",
        "text-on-inverse": "var(--text-on-inverse)",
        "text-on-inverse-muted": "var(--text-on-inverse-muted)",
        "accent-gold": {
          DEFAULT: "var(--accent-gold)",
          foreground: "var(--accent-gold-foreground)",
          "on-inverse": "var(--accent-gold-on-inverse)",
        },
        "accent-blue": {
          DEFAULT: "var(--accent-blue)",
          "on-inverse": "var(--accent-blue-on-inverse)",
        },
        success: {
          DEFAULT: "var(--success)",
          foreground: "var(--success-foreground)",
        },
        warning: {
          DEFAULT: "var(--warning)",
          foreground: "var(--warning-foreground)",
        },
        brown: "var(--brown)",

        // shadcn/ui aliases (driven by the semantic tokens)
        background: "var(--background)",
        foreground: "var(--foreground)",
        card: {
          DEFAULT: "var(--card)",
          foreground: "var(--card-foreground)",
        },
        popover: {
          DEFAULT: "var(--popover)",
          foreground: "var(--popover-foreground)",
        },
        primary: {
          DEFAULT: "var(--primary)",
          foreground: "var(--primary-foreground)",
        },
        secondary: {
          DEFAULT: "var(--secondary)",
          foreground: "var(--secondary-foreground)",
        },
        muted: {
          DEFAULT: "var(--muted)",
          foreground: "var(--muted-foreground)",
        },
        accent: {
          DEFAULT: "var(--accent)",
          foreground: "var(--accent-foreground)",
        },
        destructive: {
          DEFAULT: "var(--destructive)",
          foreground: "var(--destructive-foreground)",
        },
        border: "var(--border)",
        input: "var(--input)",
        ring: "var(--ring)",
        chart: {
          "1": "var(--chart-1)",
          "2": "var(--chart-2)",
          "3": "var(--chart-3)",
          "4": "var(--chart-4)",
          "5": "var(--chart-5)",
        },
      },
      fontFamily: {
        sans: ["var(--font-inter)", "ui-sans-serif", "system-ui", "sans-serif"],
        display: ["var(--font-playfair)", "ui-serif", "Georgia", "serif"],
      },
      // Responsive type scale (same steps as --text-xs ... --text-5xl in globals.css)
      fontSize: {
        xs: "var(--text-xs)",
        sm: "var(--text-sm)",
        base: "var(--text-base)",
        lg: "var(--text-lg)",
        xl: "var(--text-xl)",
        "2xl": "var(--text-2xl)",
        "3xl": "var(--text-3xl)",
        "4xl": "var(--text-4xl)",
        "5xl": "var(--text-5xl)",
      },
      // Motion tokens (zeroed by the global prefers-reduced-motion rule)
      transitionDuration: {
        fast: "var(--dur-fast)",
        DEFAULT: "var(--dur)",
        slow: "var(--dur-slow)",
      },
      transitionTimingFunction: {
        premium: "var(--ease)",
      },
      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
      },
      scale: {
        "200": "2",
      },
    },
  },
  plugins: [],
};
export default config;
