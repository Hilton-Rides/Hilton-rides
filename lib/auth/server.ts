/**
 * Server-side authorization (Requirements 2.1, 2.2, 2.3).
 * Server-only: uses the cookie-based Supabase client.
 */

import { createClient } from "@/lib/supabase/server";
import { resolvePermissions } from "./permissions";
import type { Permission, RoleName, RolePermissionMap } from "./types";

/** The caller is not signed in. */
export class AuthnError extends Error {
  constructor(message = "You must be signed in to perform this action") {
    super(message);
    this.name = "AuthnError";
  }
}

/** The caller is signed in but lacks the required permission. */
export class AuthzError extends Error {
  constructor(
    public readonly permission: Permission,
    public readonly userId?: string,
    message = "You don't have permission to perform this action",
  ) {
    super(message);
    this.name = "AuthzError";
  }
}

type SupabaseLike = Awaited<ReturnType<typeof createClient>>;

/**
 * Load a user's effective permissions (union over all held roles) from
 * `user_roles` / `role_permissions`. With the session client this works for
 * the signed-in user's own id (RLS exposes only own user_roles); pass a
 * service-role client to resolve any user.
 */
export async function getEffectivePermissions(
  userId: string,
  client?: SupabaseLike,
): Promise<Set<Permission>> {
  const supabase = client ?? (await createClient());

  const { data, error } = await (supabase as any)
    .from("user_roles")
    .select("roles(name, role_permissions(permissions(name)))")
    .eq("user_id", userId);

  if (error) throw new Error(`Failed to load permissions: ${error.message}`);

  const roles: RoleName[] = [];
  const map: RolePermissionMap = {};
  for (const row of (data ?? []) as any[]) {
    const role = row.roles;
    if (!role?.name) continue;
    roles.push(role.name as RoleName);
    const perms: Permission[] = (role.role_permissions ?? [])
      .map((rp: any) => rp.permissions?.name)
      .filter(Boolean);
    map[role.name as RoleName] = perms;
  }
  return resolvePermissions(roles, map);
}

/**
 * Verify on the server that the caller is authenticated and holds
 * `permission`. Throws AuthnError / AuthzError; never changes data.
 */
export async function authorize(
  permission: Permission,
): Promise<{ userId: string }> {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) throw new AuthnError();

  const permissions = await getEffectivePermissions(user.id, supabase);
  if (!permissions.has(permission)) throw new AuthzError(permission, user.id);

  return { userId: user.id };
}
