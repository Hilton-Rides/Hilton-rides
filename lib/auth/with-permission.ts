/**
 * Permission-guarded server action wrapper (Requirements 2.1-2.3).
 * `fn` runs only after `authorize` succeeds, so rejected callers cause no
 * data change.
 */

import { ErrorLoggingService } from "@/lib/services/error-logging.service";
import { MonitoringService } from "@/lib/services/monitoring.service";
import { createClient } from "@/lib/supabase/server";
import type { ActionResult } from "@/lib/utils/server-action-wrapper";
import { authorize, AuthnError, AuthzError } from "./server";
import type { Permission } from "./types";

export type PermissionGuardResult =
  | { ok: true; userId: string }
  | { ok: false; error: string };

/**
 * Guard for server actions whose body returns its own ActionResult.
 * Built on `withPermission`: call it first and return early on `!ok`.
 *
 *   const guard = await guardPermission("bookings.read", "getAllBookings");
 *   if (!guard.ok) return { success: false, error: guard.error };
 */
export async function guardPermission(
  permission: Permission,
  actionName: string,
): Promise<PermissionGuardResult> {
  const result = await withPermission(permission, actionName, async (userId) => userId);
  if (result.success && result.data) return { ok: true, userId: result.data };
  return { ok: false, error: result.error ?? "Authorization failed" };
}

export async function withPermission<T>(
  permission: Permission,
  actionName: string,
  fn: (userId: string) => Promise<T>,
): Promise<ActionResult<T>> {
  try {
    const { userId } = await authorize(permission);
    const result = await MonitoringService.trackServerAction(actionName, () =>
      fn(userId),
    );
    return { success: true, data: result };
  } catch (error) {
    if (error instanceof AuthnError) {
      await ErrorLoggingService.logAuthFailure(
        "Unauthenticated privileged action call",
        undefined,
        { actionName, permission },
      );
      return { success: false, error: error.message };
    }

    if (error instanceof AuthzError) {
      await ErrorLoggingService.logAuthFailure(
        "Unauthorized privileged action call",
        undefined,
        { actionName, permission, userId: error.userId },
      );
      return { success: false, error: error.message };
    }

    let userId: string | undefined;
    try {
      const supabase = await createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      userId = user?.id;
    } catch {
      // Ignore auth errors during error handling
    }

    await ErrorLoggingService.logServerActionError(
      actionName,
      error instanceof Error ? error : new Error(String(error)),
      userId,
    );

    return {
      success: false,
      error:
        error instanceof Error ? error.message : "An unexpected error occurred",
    };
  }
}
