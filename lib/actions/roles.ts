/**
 * Role Assignment / Revocation Server Actions
 *
 * Gated on `roles.manage`; every change is checked with `evaluateRoleChange`
 * (super-admin grant rule, last-super-admin protection) and recorded via the
 * audit logger with before/after role lists.
 * Requirements: 1.8, 1.9, 1.10, 1.11
 *
 * Uses the session client on purpose: RLS (migration 005) independently enforces
 * roles.manage, the no-self-change rule and the Super_Administrator grant rule.
 */
"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { guardPermission } from "@/lib/auth/with-permission";
import { getEffectivePermissions } from "@/lib/auth/server";
import { evaluateRoleChange } from "@/lib/auth";
import {
  ROLE_NAMES,
  ROLES_MANAGE_PERMISSION,
  SUPER_ADMIN_ROLE,
  type RoleChange,
  type RoleName,
} from "@/lib/auth/types";
import { logAudit, resolveActorRoles } from "@/lib/audit/audit-logger";

type ActionResult<T = void> = {
  success: boolean;
  error?: string;
  data?: T;
};

type Db = Awaited<ReturnType<typeof createClient>>;

async function loadUserRoles(db: Db, userId: string): Promise<RoleName[]> {
  const { data, error } = await (db as any)
    .from("user_roles")
    .select("roles(name)")
    .eq("user_id", userId);
  if (error) throw new Error(`Failed to load roles: ${error.message}`);
  return ((data ?? []) as any[])
    .map((r) => r.roles?.name as RoleName | undefined)
    .filter((n): n is RoleName => Boolean(n))
    .sort();
}

async function countSuperAdmins(db: Db): Promise<number> {
  const { count, error } = await (db as any)
    .from("user_roles")
    .select("user_id, roles!inner(name)", { count: "exact", head: true })
    .eq("roles.name", SUPER_ADMIN_ROLE);
  if (error) throw new Error(`Failed to count super admins: ${error.message}`);
  return count ?? 0;
}

async function changeRole(
  targetUserId: string,
  role: RoleName,
  action: RoleChange["action"],
  actionName: string,
): Promise<ActionResult<{ roles: RoleName[] }>> {
  const guard = await guardPermission(ROLES_MANAGE_PERMISSION, actionName);
  if (!guard.ok) return { success: false, error: guard.error };

  if (!targetUserId || !(ROLE_NAMES as readonly string[]).includes(role)) {
    return { success: false, error: "Invalid user or role" };
  }

  try {
    const db = await createClient();
    const actorId = guard.userId;

    const [actorRoles, actorPermissions, targetRoles, superAdminCount] =
      await Promise.all([
        resolveActorRoles(actorId, db),
        getEffectivePermissions(actorId, db),
        loadUserRoles(db, targetUserId),
        countSuperAdmins(db),
      ]);

    const decision = evaluateRoleChange(
      {
        actor: { roles: actorRoles as RoleName[], permissions: actorPermissions },
        targetRoles,
        superAdminCount,
      },
      { action, role },
    );
    if (!decision.allowed) {
      return { success: false, error: decision.reason ?? "Role change not allowed" };
    }

    const holds = targetRoles.includes(role);
    if (action === "assign" && holds) {
      return { success: false, error: "User already has this role" };
    }
    if (action === "revoke" && !holds) {
      return { success: false, error: "User does not have this role" };
    }

    const { data: roleRow, error: roleErr } = await (db as any)
      .from("roles")
      .select("id")
      .eq("name", role)
      .single();
    if (roleErr || !roleRow) {
      return { success: false, error: "Role not found" };
    }

    if (action === "assign") {
      const { error } = await (db as any).from("user_roles").insert({
        user_id: targetUserId,
        role_id: roleRow.id,
        assigned_by: actorId,
      });
      if (error) return { success: false, error: error.message };
    } else {
      const { error } = await (db as any)
        .from("user_roles")
        .delete()
        .eq("user_id", targetUserId)
        .eq("role_id", roleRow.id);
      if (error) return { success: false, error: error.message };
    }

    const afterRoles = (
      action === "assign"
        ? [...targetRoles, role]
        : targetRoles.filter((r) => r !== role)
    ).sort();

    try {
      await logAudit(
        {
          actorId,
          action,
          resourceType: "user_roles",
          resourceId: targetUserId,
          before: { roles: targetRoles },
          after: { roles: afterRoles },
        },
        db,
      );
    } catch (auditError) {
      // Audit must not be lost silently: undo the change and fail.
      if (action === "assign") {
        await (db as any)
          .from("user_roles")
          .delete()
          .eq("user_id", targetUserId)
          .eq("role_id", roleRow.id);
      } else {
        await (db as any).from("user_roles").insert({
          user_id: targetUserId,
          role_id: roleRow.id,
          assigned_by: actorId,
        });
      }
      return {
        success: false,
        error:
          auditError instanceof Error
            ? `Role change aborted: ${auditError.message}`
            : "Role change aborted: audit failed",
      };
    }

    revalidatePath("/admin");
    return { success: true, data: { roles: afterRoles } };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "An unexpected error occurred",
    };
  }
}

/** Assign a role to a user (requires `roles.manage`). */
export async function assignRole(
  targetUserId: string,
  role: RoleName,
): Promise<ActionResult<{ roles: RoleName[] }>> {
  return changeRole(targetUserId, role, "assign", "assignRole");
}

/** Revoke a role from a user (requires `roles.manage`). */
export async function revokeRole(
  targetUserId: string,
  role: RoleName,
): Promise<ActionResult<{ roles: RoleName[] }>> {
  return changeRole(targetUserId, role, "revoke", "revokeRole");
}
