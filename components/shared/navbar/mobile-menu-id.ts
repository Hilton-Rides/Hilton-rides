/**
 * `id` of the mobile drawer; the menu button points at it with
 * `aria-controls`. Kept apart from `mobile-drawer.tsx` so the navbar can use
 * it without pulling the lazily loaded drawer into the first-load bundle.
 */
export const MOBILE_MENU_ID = "mobile-menu";
