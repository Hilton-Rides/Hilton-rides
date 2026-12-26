import {
  ROLES_MANAGE_PERMISSION,
  SUPER_ADMIN_ROLE,
  type NavItem,
  type Permission,
  type RoleChange,
  type RoleChangeContext,
  type RoleChangeResult,
  type RoleName,
  type RolePermissionMap,
} from "./types";

/**
 * Effective permissions = union of the permissions of every held role.
 * Super_Administrator holds every permission in the catalogue (all
 * permissions appearing anywhere in the map).
 */
export function resolvePermissions(
  roles: readonly RoleName[],
  map: RolePermissionMap
): Set<Permission> {
  const result = new Set<Permission>();

  if (roles.includes(SUPER_ADMIN_ROLE)) {
    for (const perms of Object.values(map)) {
      for (const p of perms ?? []) result.add(p);
    }
    return result;
  }

  for (const role of roles) {
    for (const p of map[role] ?? []) result.add(p);
  }
  return result;
}

/**
 * Pure guard for role assignment/revocation (Requirements 1.9-1.11).
 */
export function evaluateRoleChange(
  ctx: RoleChangeContext,
  change: RoleChange
): RoleChangeResult {
  const { actor, targetRoles, superAdminCount } = ctx;

  if (!actor.permissions.has(ROLES_MANAGE_PERMISSION)) {
    return { allowed: false, reason: "Missing roles.manage permission" };
  }

  const actorIsSuperAdmin = actor.roles.includes(SUPER_ADMIN_ROLE);

  if (
    change.action === "assign" &&
    change.role === SUPER_ADMIN_ROLE &&
    !actorIsSuperAdmin
  ) {
    return {
      allowed: false,
      reason: "Only a Super_Administrator can assign the Super_Administrator role",
    };
  }

  if (
    change.action === "revoke" &&
    change.role === SUPER_ADMIN_ROLE &&
    targetRoles.includes(SUPER_ADMIN_ROLE) &&
    superAdminCount <= 1
  ) {
    return {
      allowed: false,
      reason: "Cannot revoke the Super_Administrator role from the last Super_Administrator",
    };
  }

  return { allowed: true };
}

/** Keep nav items whose required permission is held; filters children too. */
export function filterNav(
  items: readonly NavItem[],
  perms: ReadonlySet<Permission>
): NavItem[] {
  const out: NavItem[] = [];
  for (const item of items) {
    if (!perms.has(item.permission)) continue;
    out.push(
      item.children
        ? { ...item, children: filterNav(item.children, perms) }
        : item
    );
  }
  return out;
}
