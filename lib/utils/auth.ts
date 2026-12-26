/**
 * Authentication Utility Functions
 * Helper functions for authentication and authorization
 * Requirements: 1.7, 26.3
 */

import { createClient } from "@/lib/supabase/server";
import { getEffectivePermissions } from "@/lib/auth/server";
import { getVisibleAdminNav } from "@/lib/auth/admin-nav";

/**
 * Check if the current user is staff (holds at least one admin permission).
 * Permission-based; does not read the legacy profiles.role column.
 * Requirements: 2.4, 2.8
 */
export async function isAdmin(): Promise<boolean> {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return false;
    const permissions = await getEffectivePermissions(user.id, supabase);
    return getVisibleAdminNav(permissions).length > 0;
  } catch (error) {
    return false;
  }
}
/**
 * Get the current authenticated user
 */
export async function getCurrentUser() {
  try {
    const supabase = await createClient();

    const {
      data: { user },
    } = await supabase.auth.getUser();

    return user;
  } catch (error) {
    return null;
  }
}

/**
 * Get the current user's profile
 */
export async function getCurrentProfile() {
  try {
    const supabase = await createClient();

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return null;
    }

    const { data: profile } = await (supabase as any)
      .from("profiles")
      .select("*")
      .eq("id", user.id)
      .single();

    return profile;
  } catch (error) {
    return null;
  }
}
