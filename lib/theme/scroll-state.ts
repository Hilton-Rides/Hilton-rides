/**
 * Navbar scroll state (Req 5.3-5.5). Pure.
 *
 * The navbar turns opaque once the scroll offset exceeds the threshold
 * (strictly greater: exactly 24 px is still transparent, Req 5.3/5.4).
 * Pages without a full-bleed hero are always opaque (Req 5.5); the caller
 * handles that case by not consulting this function.
 */

/** Scroll offset in px above which the navbar becomes opaque. */
export const NAVBAR_OPAQUE_THRESHOLD = 24;

/**
 * Returns true when the navbar should render its opaque surface.
 * Non-finite or negative `scrollY` (NaN, ±Infinity, overscroll bounce) is
 * treated as 0, so the result is false. A non-finite or negative `threshold`
 * falls back to the default.
 */
export function navbarIsOpaque(
  scrollY: number,
  threshold: number = NAVBAR_OPAQUE_THRESHOLD,
): boolean {
  if (!Number.isFinite(scrollY) || scrollY < 0) return false;
  const limit =
    Number.isFinite(threshold) && threshold >= 0
      ? threshold
      : NAVBAR_OPAQUE_THRESHOLD;
  return scrollY > limit;
}
