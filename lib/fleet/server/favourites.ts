/**
 * Favourites: `toggleFavourite` server action and `getFavourites` loader.
 *
 * Uses the cookie-bound Supabase client so the owner-only RLS policy
 * (`fav_owner_all` on `vehicle_favourites`) applies. Queries are also scoped
 * to the authenticated user explicitly.
 * Requirements: 18.2, 18.4, 18.5
 */

"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export type ToggleFavouriteResult =
  | { success: true; favourited: boolean }
  | { success: false; error: string; requiresAuth?: boolean };

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Adds the vehicle to the signed-in user's favourites, or removes it if
 * already saved. Unauthenticated callers get `requiresAuth: true` so the
 * client can redirect to sign-in (Req 18.3).
 */
export async function toggleFavourite(
  vehicleId: string,
): Promise<ToggleFavouriteResult> {
  try {
    if (typeof vehicleId !== "string" || !UUID_RE.test(vehicleId)) {
      return { success: false, error: "Invalid vehicle" };
    }

    // vehicle_favourites is not in the generated Database types yet.
    const supabase = (await createClient()) as any;
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      return {
        success: false,
        error: "You must be signed in to save favourites",
        requiresAuth: true,
      };
    }

    const { data: existing, error: lookupError } = await supabase
      .from("vehicle_favourites")
      .select("vehicle_id")
      .eq("user_id", user.id)
      .eq("vehicle_id", vehicleId)
      .maybeSingle();

    if (lookupError) {
      return { success: false, error: "Failed to update favourite" };
    }

    if (existing) {
      const { error } = await supabase
        .from("vehicle_favourites")
        .delete()
        .eq("user_id", user.id)
        .eq("vehicle_id", vehicleId);
      if (error) {
        return { success: false, error: "Failed to update favourite" };
      }
      revalidatePath("/dashboard");
      return { success: true, favourited: false };
    }

    // Composite primary key keeps at most one row per user and vehicle (18.4);
    // a concurrent duplicate insert (23505) means it is already saved.
    const { error } = await supabase
      .from("vehicle_favourites")
      .insert({ user_id: user.id, vehicle_id: vehicleId });
    if (error && error.code !== "23505") {
      return { success: false, error: "Failed to update favourite" };
    }

    revalidatePath("/dashboard");
    return { success: true, favourited: true };
  } catch {
    return { success: false, error: "Failed to update favourite" };
  }
}

/**
 * Returns the signed-in user's favourite vehicle ids, newest first.
 * Returns an empty list when unauthenticated or on error.
 */
export async function getFavourites(): Promise<string[]> {
  try {
    // vehicle_favourites is not in the generated Database types yet.
    const supabase = (await createClient()) as any;
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return [];

    const { data, error } = await supabase
      .from("vehicle_favourites")
      .select("vehicle_id")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });

    if (error || !data) return [];
    return data.map((row: { vehicle_id: string }) => row.vehicle_id as string);
  } catch {
    return [];
  }
}
