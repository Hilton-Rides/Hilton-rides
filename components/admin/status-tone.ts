/**
 * Admin status badge tones (premium-redesign Requirement 21.7, 1.7, 4.3).
 *
 * Every tone is a Design_System token pair, so the text keeps at least
 * 4.5:1 contrast against its fill in both themes:
 * - solid fills pair a fill token with its foreground token;
 * - outline tones put the accent or status text token on the transparent
 *   surface it sits on (these tokens are tuned for 4.5:1 on every surface
 *   token);
 * - success uses the `--success` pair and pending the `--warning` text token.
 *
 * Tinted fills such as `bg-accent-gold/15 text-accent-gold` are avoided on
 * purpose: the tint lowers the light-theme ratio below 4.5:1.
 */

export type StatusTone =
  | "success"
  | "pending"
  | "info"
  | "danger"
  | "neutral";

export const STATUS_TONE: Record<StatusTone, string> = {
  success: "border border-transparent bg-success text-success-foreground",
  pending: "border border-warning/50 bg-transparent text-warning",
  info: "border border-accent-blue/50 bg-transparent text-accent-blue",
  danger:
    "border border-transparent bg-destructive text-destructive-foreground",
  neutral: "border border-border bg-surface-muted text-text-muted",
};

/**
 * Loyalty tier badges. Bronze and platinum sit on fills that are dark in
 * both themes (brown, surface-inverse), so they use the on-inverse text
 * token; silver and gold reuse the neutral and gold token pairs.
 */
export const LOYALTY_TIER_TONE: Record<string, string> = {
  bronze: "border-transparent bg-brown text-text-on-inverse",
  silver: "border-border bg-surface-muted text-text-primary",
  gold: "border-transparent bg-accent-gold text-accent-gold-foreground",
  platinum:
    "border-accent-gold-on-inverse/40 bg-surface-inverse text-text-on-inverse",
};

/**
 * Support ticket priority badges, from least to most urgent.
 */
export const PRIORITY_TONE: Record<string, string> = {
  low: STATUS_TONE.neutral,
  medium: STATUS_TONE.info,
  high: STATUS_TONE.pending,
  urgent: STATUS_TONE.danger,
};

/** Base badge shape shared by admin tables and modals. */
export const BADGE_BASE =
  "inline-flex items-center rounded-full px-2 py-1 text-xs font-medium";

export function statusToneClass(tone: StatusTone): string {
  return STATUS_TONE[tone];
}
