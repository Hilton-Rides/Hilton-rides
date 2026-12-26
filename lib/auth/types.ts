/**
 * Access-control types. Role and permission names match
 * supabase/migrations/004_access_control.sql.
 */

/** Permission key in `resource.action` form, e.g. "bookings.update". */
export type Permission = `${string}.${string}`;

export const ROLE_NAMES = [
  "Customer",
  "Super_Administrator",
  "Administrator",
  "Fleet_Manager",
  "Booking_Manager",
  "Finance_Manager",
  "Customer_Support",
  "Driver",
  "Chauffeur",
  "Corporate_Account_Manager",
  "Content_Editor",
] as const;

export type RoleName = (typeof ROLE_NAMES)[number];

export const SUPER_ADMIN_ROLE: RoleName = "Super_Administrator";
export const ROLES_MANAGE_PERMISSION: Permission = "roles.manage";

/** Mapping of each role to the permissions it grants. */
export type RolePermissionMap = Partial<Record<RoleName, readonly Permission[]>>;

/** The acting user performing a role change. */
export interface RoleChangeActor {
  roles: readonly RoleName[];
  /** Effective permissions of the actor (see resolvePermissions). */
  permissions: ReadonlySet<Permission>;
}

export interface RoleChangeContext {
  actor: RoleChangeActor;
  /** Roles the target user currently holds. */
  targetRoles: readonly RoleName[];
  /** Number of users currently holding Super_Administrator. */
  superAdminCount: number;
}

export interface RoleChange {
  action: "assign" | "revoke";
  role: RoleName;
}

export interface RoleChangeResult {
  allowed: boolean;
  reason?: string;
}

export interface NavItem {
  label: string;
  href: string;
  /** Permission required to see this item. */
  permission: Permission;
  children?: NavItem[];
}
