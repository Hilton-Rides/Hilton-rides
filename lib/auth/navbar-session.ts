import "server-only";
/**
 * Server-side state for the navbar (Requirements 8.1-8.6).
 *
 * Reuses the project's existing mechanisms, nothing new:
 * - session: `createClient().auth.getUser()` (lib/supabase/server), the same
 *   call the admin layout and middleware use
 * - staff: `getEffectivePermissions` + `getVisibleAdminNav`, the same test the
 *   admin layout (and `isAdmin()`) applies, so the Admin link is shown exactly
 *   when /admin lets the user in
 * - unread count: the existing `getUnreadNotificationCount` action, for
 *   staff only
 * - self-drive: `loadSystemSettings().selfDriveEnabled` (fallback true)
 *
 * Every step is resilient: any failure degrades to the signed-out state (or
 * the default for that one value) instead of throwing into the layout.
 * Next.js control-flow errors (the "Dynamic server usage" signal `cookies()`
 * throws during static generation, redirects, not-found) are re-thrown with
 * `unstable_rethrow` so the route is still marked dynamic instead of being
 * logged as a failed session lookup.
 */
import { unstable_rethrow } from "next/navigation";
import { getUnreadNotificationCount } from "@/lib/actions/notifications";
import { createClient } from "@/lib/supabase/server";
import { loadSystemSettings } from "@/lib/settings/server";
import {
  SIGNED_OUT_NAVBAR_STATE,
  normalizeUnreadCount,
  toNavbarSession,
  type NavbarState,
} from "@/lib/nav/account";
import { getVisibleAdminNav } from "./admin-nav";
import { getEffectivePermissions } from "./server";

async function readSelfDriveEnabled(): Promise<boolean> {
  try {
    return (await loadSystemSettings()).selfDriveEnabled !== false;
  } catch (error) {
    unstable_rethrow(error);
    console.error("navbar: could not read self_drive_enabled", error);
    return true;
  }
}

async function readSessionState(): Promise<
  Pick<NavbarState, "session" | "isStaff" | "unreadCount">
> {
  const signedOut = {
    session: null,
    isStaff: false,
    unreadCount: 0,
  };
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();
    if (error || !user) return signedOut;

    const session = toNavbarSession({
      id: user.id,
      email: user.email,
      fullName: user.user_metadata?.full_name ?? user.user_metadata?.name,
    });

    let isStaff = false;
    try {
      const permissions = await getEffectivePermissions(user.id, supabase);
      isStaff = getVisibleAdminNav(permissions).length > 0;
    } catch (staffError) {
      unstable_rethrow(staffError);
      console.error("navbar: could not resolve staff status", staffError);
    }

    let unreadCount = 0;
    if (isStaff) {
      try {
        const result = await getUnreadNotificationCount();
        if (result.success) {
          unreadCount = normalizeUnreadCount(result.data?.count);
        }
      } catch (countError) {
        unstable_rethrow(countError);
        console.error("navbar: could not read unread count", countError);
      }
    }

    return { session, isStaff, unreadCount };
  } catch (error) {
    unstable_rethrow(error);
    console.error("navbar: session lookup failed; rendering signed out", error);
    return signedOut;
  }
}

/**
 * Resolves everything the Navbar needs. Never throws.
 */
export async function getNavbarState(): Promise<NavbarState> {
  try {
    const [sessionState, selfDriveEnabled] = await Promise.all([
      readSessionState(),
      readSelfDriveEnabled(),
    ]);
    return { ...sessionState, selfDriveEnabled };
  } catch (error) {
    unstable_rethrow(error);
    console.error("navbar: state lookup failed", error);
    return { ...SIGNED_OUT_NAVBAR_STATE };
  }
}
