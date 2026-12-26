/**
 * Account area data shared by the server (which builds the session) and the
 * navbar (which renders it). Requirements 8.1-8.4.
 *
 * Client-safe: no "use client", no server-only imports, no icons. The only
 * import is the pure admin-nav module for the admin dashboard href.
 */
import { ADMIN_DASHBOARD_HREF } from "@/lib/auth/admin-nav";

/**
 * The minimal, serialisable user info the navbar receives from the server.
 * Contains no tokens, secrets or role data.
 */
export interface NavbarSession {
  readonly id: string;
  /** Display name; falls back to the e-mail local part. */
  readonly name: string;
  readonly email: string;
}

/** Everything the server resolves for the navbar. */
export interface NavbarState {
  session: NavbarSession | null;
  isStaff: boolean;
  unreadCount: number;
  selfDriveEnabled: boolean;
}

/** Safe state for a signed-out visitor (also the fallback on any failure). */
export const SIGNED_OUT_NAVBAR_STATE: Readonly<NavbarState> = Object.freeze({
  session: null,
  isStaff: false,
  unreadCount: 0,
  selfDriveEnabled: true,
});

export const SIGN_IN_HREF = "/login";
export const REGISTER_HREF = "/register";

/**
 * Returns `path` when it is a same-site relative path, else `fallback`.
 * Rejects absolute URLs, protocol-relative `//` and `/\` forms, and any
 * control character (browsers strip tabs and newlines, which would turn
 * `/\t/host` into `//host`).
 */
export function safeReturnPath(path: unknown, fallback: string): string {
  if (typeof path !== "string" || !path.startsWith("/")) return fallback;
  if (/^\/[/\\]/.test(path)) return fallback;
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u001f\u007f]/.test(path)) return fallback;
  return path;
}

/**
 * Sign-in URL carrying a return path (`redirectTo`, the parameter the
 * middleware also sets). Only same-origin paths are kept; anything else
 * (absolute or protocol-relative URLs) falls back to "/".
 */
export function signInHrefWithReturn(returnPath: string): string {
  return `${SIGN_IN_HREF}?redirectTo=${encodeURIComponent(safeReturnPath(returnPath, "/"))}`;
}
export const ADMIN_HREF = ADMIN_DASHBOARD_HREF;

export interface AccountLink {
  readonly id: string;
  readonly label: string;
  readonly href: string;
}

/**
 * Account links for a signed-in user (Requirement 8.2). Bookings, favourites
 * and profile are views inside `/dashboard`, selected with `?tab=`. The
 * dashboard falls back to the bookings tab for an unknown tab.
 */
export const ACCOUNT_LINKS: readonly AccountLink[] = [
  { id: "dashboard", label: "My Dashboard", href: "/dashboard" },
  { id: "bookings", label: "My Bookings", href: "/dashboard?tab=bookings" },
  {
    id: "favourites",
    label: "Favourites",
    href: "/dashboard?tab=favourites",
  },
  { id: "profile", label: "Profile", href: "/dashboard?tab=profile" },
];

/** Shown to Staff_Users only (Requirement 8.3). */
export const STAFF_LINK: AccountLink = {
  id: "admin",
  label: "Admin Dashboard",
  href: ADMIN_HREF,
};

/** Counts above this show as "99+". */
export const UNREAD_BADGE_CAP = 99;

/** Coerces any value to a non-negative integer. */
export function normalizeUnreadCount(value: unknown): number {
  const n = typeof value === "number" ? Math.floor(value) : Number.NaN;
  return Number.isFinite(n) && n > 0 ? n : 0;
}

/** Badge text: the count, or "99+" above the cap. */
export function formatUnreadCount(count: number): string {
  const n = normalizeUnreadCount(count);
  return n > UNREAD_BADGE_CAP ? `${UNREAD_BADGE_CAP}+` : String(n);
}

/** Whether the staff badge is shown. */
export function showUnreadBadge(isStaff: boolean, count: number): boolean {
  return isStaff && normalizeUnreadCount(count) > 0;
}

/** "3 unread notifications", "1 unread notification", "99+ unread ...". */
export function unreadPhrase(count: number): string {
  const n = normalizeUnreadCount(count);
  return `${formatUnreadCount(n)} unread notification${n === 1 ? "" : "s"}`;
}

/** Accessible name of the account trigger (Requirement 8.4). */
export function accountMenuLabel(
  name: string,
  isStaff: boolean,
  unreadCount: number,
): string {
  const base = `Account menu for ${name}`;
  return showUnreadBadge(isStaff, unreadCount)
    ? `${base}, ${unreadPhrase(unreadCount)}`
    : base;
}

/** Up to two initials from the name, else the first letter of the e-mail. */
export function getInitials(name: string, email = ""): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const letters =
    words.length >= 2
      ? [words[0], words[words.length - 1]]
      : words.length === 1
        ? [words[0]]
        : [];
  const initials = letters
    .map((word) => Array.from(word)[0] ?? "")
    .join("")
    .toUpperCase();
  if (initials) return initials;
  return (Array.from(email.trim())[0] ?? "?").toUpperCase();
}

/** First word of the display name, shown next to the avatar. */
export function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] ?? name;
}

/** Builds the minimal session from raw user fields. */
export function toNavbarSession(user: {
  id: string;
  email?: string | null;
  fullName?: unknown;
}): NavbarSession {
  const email = user.email ?? "";
  const fullName =
    typeof user.fullName === "string" ? user.fullName.trim() : "";
  const name = fullName || email.split("@")[0] || "Account";
  return { id: user.id, name, email };
}
