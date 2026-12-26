/**
 * Typed navigation model shared by the desktop Navbar, the Mobile_Menu and
 * tests (Requirements 5.2, 5.6, 5.7, 6.1, 6.2).
 *
 * Deliberately free of "use client", of server-only imports and of icon
 * components (entries name their icon; see `NavIconName`).
 *
 * Every `href` must resolve to an existing page under `app/`; `config.test.ts`
 * enforces that.
 */

import { SERVICES, visibleServices, type ServiceId } from "./services";

/**
 * Phosphor icon for a menu entry, by name. The icon components live in
 * `components/shared/navbar/nav-icons.tsx`, which loads only when a menu
 * opens, so this module carries no icon code (Requirement 24.6).
 */
export type NavIconName =
  | "AirplaneTilt"
  | "Briefcase"
  | "Bus"
  | "Car"
  | "CarProfile"
  | "Clock"
  | "Crown"
  | "Jeep"
  | "Key"
  | "Lightning"
  | "Scales"
  | "SquaresFour"
  | "SteeringWheel"
  | "Taxi"
  | "Van";

/** One row in a dropdown panel or an expandable Mobile_Menu group. */
export interface NavEntry {
  /** Stable key, unique within its menu. */
  readonly id: string;
  readonly label: string;
  readonly href: string;
  readonly description: string;
  readonly icon: NavIconName;
}

export interface NavLinkItem {
  readonly type: "link";
  readonly id: string;
  readonly label: string;
  readonly href: string;
}

export interface NavMenuItem {
  readonly type: "menu";
  readonly id: string;
  readonly label: string;
  /** Page the trigger itself represents; used for the active indicator. */
  readonly href: string;
  /**
   * Extra path prefixes that also mark this menu as the current section, e.g.
   * vehicle details live at `/fleet/{slug}` while the Fleet menu lives at
   * `/vehicles`.
   */
  readonly activePaths?: readonly string[];
  readonly entries: readonly NavEntry[];
}

export type NavItem = NavLinkItem | NavMenuItem;

/** Fleet_Filter slugs (design.md, `lib/fleet/filter.ts`) used by `?category=`. */
const FLEET_FILTER_ENTRIES: readonly NavEntry[] = [
  {
    id: "all",
    label: "All Vehicles",
    href: "/vehicles",
    description: "Browse the full Hilton-Rides fleet.",
    icon: "SquaresFour",
  },
  {
    id: "luxury-sedans",
    label: "Luxury Sedans",
    href: "/vehicles?category=luxury-sedans",
    description: "Refined saloons for a first-class arrival.",
    icon: "Car",
  },
  {
    id: "executive-sedans",
    label: "Executive Sedans",
    href: "/vehicles?category=executive-sedans",
    description: "Comfortable business-class sedans for the city.",
    icon: "CarProfile",
  },
  {
    id: "suvs",
    label: "SUVs",
    href: "/vehicles?category=suvs",
    description: "Spacious premium and executive SUVs.",
    icon: "Jeep",
  },
  {
    id: "luxury-suvs",
    label: "Luxury SUVs",
    href: "/vehicles?category=luxury-suvs",
    description: "Flagship SUVs with top-tier comfort.",
    icon: "Crown",
  },
  {
    id: "buses-vans",
    label: "Buses and Vans",
    href: "/vehicles?category=buses-vans",
    description: "Group transport for delegations and events.",
    icon: "Bus",
  },
  {
    id: "electric",
    label: "Electric Vehicles",
    href: "/vehicles?category=electric",
    description: "Quiet, zero-emission electric rides.",
    icon: "Lightning",
  },
  {
    id: "chauffeur",
    label: "Chauffeur Vehicles",
    href: "/vehicles?category=chauffeur",
    description: "Vehicles available with a professional driver.",
    icon: "SteeringWheel",
  },
  // Preserved from the previous navbar. `type` is the legacy Phase 1 query
  // parameter that the Fleet_Page maps to a Fleet_Filter (Requirement 16.6).
  {
    id: "limousines",
    label: "Limousines",
    href: "/vehicles?type=limousine",
    description: "Stretch and special-occasion limousines.",
    icon: "Van",
  },
  {
    id: "compare",
    label: "Compare Vehicles",
    href: "/vehicles/compare",
    description: "Compare specifications side by side.",
    icon: "Scales",
  },
];

const SERVICE_ICONS: Record<ServiceId, NavIconName> = {
  "chauffeur-services": "Taxi",
  "airport-transfers": "AirplaneTilt",
  "corporate-travel": "Briefcase",
  "hourly-hire": "Clock",
  "self-drive-rental": "Key",
};

const SERVICE_ENTRIES: readonly NavEntry[] = [
  {
    id: "all-services",
    label: "All services",
    href: "/services",
    description: "See everything Hilton-Rides offers.",
    icon: "SquaresFour",
  },
  ...SERVICES.map(
    (service): NavEntry => ({
      id: service.id,
      label: service.label,
      href: `/services#${service.id}`,
      description: service.description,
      icon: SERVICE_ICONS[service.id],
    }),
  ),
];

export const NAV_ITEMS: readonly NavItem[] = [
  {
    type: "menu",
    id: "fleet",
    label: "Fleet",
    href: "/vehicles",
    activePaths: ["/fleet"],
    entries: FLEET_FILTER_ENTRIES,
  },
  {
    type: "menu",
    id: "services",
    label: "Services",
    href: "/services",
    entries: SERVICE_ENTRIES,
  },
  { type: "link", id: "about", label: "About", href: "/about" },
  { type: "link", id: "contact", label: "Contact", href: "/contact" },
];

/** Path to the Book Now button target (Requirement 5.2). */
export const BOOK_NOW_HREF = "/vehicles";

/**
 * Navigation items for the current `self_drive_enabled` setting. The
 * Self-Drive Rental entry is removed while the setting is false, reusing
 * `visibleServices` so the dropdown matches the Services page. Does not
 * mutate `NAV_ITEMS`.
 */
export function getNavItems(options: {
  selfDriveEnabled: boolean;
}): readonly NavItem[] {
  if (options.selfDriveEnabled) return NAV_ITEMS;

  const hidden = new Set<string>(
    SERVICES.map((s) => s.id as string).filter(
      (id) => !visibleServices(false).some((s) => s.id === id),
    ),
  );
  return NAV_ITEMS.map((item) =>
    item.type === "menu" && item.id === "services"
      ? {
          ...item,
          entries: item.entries.filter((entry) => !hidden.has(entry.id)),
        }
      : item,
  );
}

function pathOnly(value: string): string {
  const end = value.search(/[?#]/);
  const path = end === -1 ? value : value.slice(0, end);
  if (path.length > 1 && path.endsWith("/")) return path.replace(/\/+$/, "") || "/";
  return path;
}

/**
 * Whether `pathname` is the page at `href` or inside it. `"/"` matches only
 * itself. Other hrefs match exactly or on a segment boundary, so `/vehicles`
 * matches `/vehicles/abc` but not `/vehiclesfoo`. Query strings and hash
 * fragments on either argument are ignored.
 */
export function isActivePath(pathname: string, href: string): boolean {
  const current = pathOnly(pathname);
  const target = pathOnly(href);
  if (target === "/") return current === "/";
  return current === target || current.startsWith(`${target}/`);
}

/** Active state for a top-level item (used for `aria-current="page"`). */
export function isNavItemActive(pathname: string, item: NavItem): boolean {
  if (isActivePath(pathname, item.href)) return true;
  return (
    item.type === "menu" &&
    (item.activePaths ?? []).some((path) => isActivePath(pathname, path))
  );
}
