/**
 * Server Action Wrapper
 *
 * Provides consistent error handling for Server Actions.
 * Requirements: 27.1, 27.2, 56.1
 */

import { ErrorLoggingService } from "@/lib/services/error-logging.service";
import { MonitoringService } from "@/lib/services/monitoring.service";
import { withPermission } from "@/lib/auth/with-permission";
import type { Permission } from "@/lib/auth/types";
import { createClient } from "@/lib/supabase/server";

export interface ActionResult<T = void> {
  success: boolean;
  data?: T;
  error?: string;
}

/**
 * Wrap a Server Action with error handling and logging
 */
export async function withErrorHandling<T>(
  actionName: string,
  fn: () => Promise<T>,
): Promise<ActionResult<T>> {
  try {
    // Track performance
    const result = await MonitoringService.trackServerAction(actionName, fn);

    return {
      success: true,
      data: result,
    };
  } catch (error) {
    // Get current user for logging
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

    // Log the error
    await ErrorLoggingService.logServerActionError(
      actionName,
      error instanceof Error ? error : new Error(String(error)),
      userId,
    );

    // Return user-friendly error
    return {
      success: false,
      error:
        error instanceof Error ? error.message : "An unexpected error occurred",
    };
  }
}

/**
 * Wrap an authenticated Server Action
 * Ensures user is authenticated before executing
 */
export async function withAuth<T>(
  actionName: string,
  fn: (userId: string) => Promise<T>,
): Promise<ActionResult<T>> {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      await ErrorLoggingService.logAuthFailure(
        "Unauthenticated Server Action call",
        undefined,
        { actionName },
      );

      return {
        success: false,
        error: "You must be signed in to perform this action",
      };
    }

    // Track performance
    const result = await MonitoringService.trackServerAction(actionName, () =>
      fn(user.id),
    );

    return {
      success: true,
      data: result,
    };
  } catch (error) {
    // Get current user for logging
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

    // Log the error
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

/**
 * Wrap an admin-only Server Action.
 * Reimplemented on top of the permission guard: the caller must be signed in
 * and hold `permission` (default `settings.manage`, held by Super_Administrator
 * and Administrator). Prefer `withPermission` with a specific permission.
 */
export async function withAdminAuth<T>(
  actionName: string,
  fn: (userId: string) => Promise<T>,
  permission: Permission = "settings.manage",
): Promise<ActionResult<T>> {
  return withPermission(permission, actionName, fn);
}