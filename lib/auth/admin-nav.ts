/**
 * Admin navigation with required permissions (Requirements 2.4, 2.5).
 * Pure module: safe to import from client components and middleware.
 */
import { filterNav } from "./permissions";
import type { NavItem, Permission } from "./types";

export const ADMIN_DASHBOARD_HREF = "/admin";

/** Every admin page except the dashboard, each with its required permission. */
export const ADMIN_NAV_ITEMS: NavItem[] = [
  { label: "Vehicles", href: "/admin/vehicles", permission: "vehicles.read" },
  { label: "Bookings", href: "/admin/bookings", permission: "bookings.read" },
  { label: "Payments", href: "/admin/payments", permission: "payments.view" },
  { label: "Analytics", href: "/admin/analytics", permission: "analytics.view" },
  { label: "Customers", href: "/admin/customers", permission: "customers.read" },
  { label: "Drivers", href: "/admin/drivers", permission: "drivers.read" },
  { label: "Pricing", href: "/admin/pricing", permission: "pricing.manage" },
  { label: "Discount Codes", href: "/admin/discount-codes", permission: "promotions.manage" },
  { label: "Support", href: "/admin/support", permission: "support.respond" },
  { label: "Maintenance", href: "/admin/maintenance", permission: "maintenance.read" },
  { label: "Partners", href: "/admin/partners", permission: "partners.read" },
  { label: "Notifications", href: "/admin/notifications", permission: "settings.manage" },
  { label: "Settings", href: "/admin/settings", permission: "settings.manage" },
  { label: "Activity Log", href: "/admin/activity-log", permission: "audit.view" },
];

/**
 * Items visible to a user. The dashboard is shown to anyone who can see at
 * least one other admin page (i.e. staff with admin access).
 */
export function getVisibleAdminNav(perms: ReadonlySet<Permission>): NavItem[] {
  const items = filterNav(ADMIN_NAV_ITEMS, perms);
  if (items.length === 0) return [];
  return [
    { label: "Dashboard", href: ADMIN_DASHBOARD_HREF, permission: items[0].permission },
    ...items,
  ];
}

/** True when the user may open `path` (an /admin... pathname). */
export function canAccessAdminPath(
  path: string,
  perms: ReadonlySet<Permission>,
): boolean {
  const visible = getVisibleAdminNav(perms);
  if (visible.length === 0) return false;
  const normalized = path.length > 1 ? path.replace(/\/+$/, "") : path;
  if (normalized === ADMIN_DASHBOARD_HREF) return true;
  const match = ADMIN_NAV_ITEMS.find(
    (i) => normalized === i.href || normalized.startsWith(i.href + "/"),
  );
  // Unknown admin sub-paths are denied by default.
  return !!match && perms.has(match.permission);
}
