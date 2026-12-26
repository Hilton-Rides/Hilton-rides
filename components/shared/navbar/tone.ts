/**
 * Colour tones for the navbar bar itself.
 *
 * - `on-dark`: transparent bar over a full-bleed hero overlay (fixed dark
 *   surface), so text uses the `on-inverse` tokens.
 * - `on-surface`: opaque or blurred bar on the page surface, so text uses the
 *   regular theme tokens.
 *
 * Class names are written out in full so Tailwind can detect them.
 */
export type NavTone = "on-dark" | "on-surface";

export interface ToneClasses {
  /** Primary text and icon colour. */
  readonly text: string;
  /** Secondary text colour. */
  readonly muted: string;
  /** Brand accent text colour. */
  readonly accent: string;
  /** Hover / focus pill fill. */
  readonly pill: string;
  /** Hover fill for icon buttons and outlined controls. */
  readonly hoverFill: string;
  /** Active route indicator fill. */
  readonly indicator: string;
  /** Focus ring colour. */
  readonly ring: string;
  /** Border colour for outlined controls. */
  readonly outline: string;
}

export const TONES: Record<NavTone, ToneClasses> = {
  "on-dark": {
    text: "text-text-on-inverse",
    muted: "text-text-on-inverse-muted",
    accent: "text-accent-gold-on-inverse",
    pill: "bg-text-on-inverse/15",
    hoverFill: "hover:bg-text-on-inverse/15",
    indicator: "bg-accent-gold-on-inverse",
    ring: "focus-visible:ring-accent-blue-on-inverse",
    outline: "border-text-on-inverse/30",
  },
  "on-surface": {
    text: "text-text-primary",
    muted: "text-text-muted",
    accent: "text-accent-gold",
    pill: "bg-text-primary/10",
    hoverFill: "hover:bg-text-primary/10",
    indicator: "bg-accent-gold",
    ring: "focus-visible:ring-ring",
    outline: "border-border",
  },
};
