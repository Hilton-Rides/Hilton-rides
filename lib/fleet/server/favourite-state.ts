/**
 * Server loaders for the favourite toggles and the dashboard favourites list
 * (Requirements 18.1, 18.6). Pages call `getFavouriteState` once and pass a
 * boolean to each card, so there is one favourites query per page, not one
 * per card. The cookie-bound client keeps the owner-only RLS policy in force.
 */
import "server-only";
import { unstable_rethrow } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { VehicleListItem } from "@/lib/fleet/types";
import { getVehiclesByIds } from "./listing";

export interface FavouriteState {
  signedIn: boolean;
  /** The signed-in user's favourite vehicle ids, newest first. */
  ids: string[];
}

export const SIGNED_OUT_FAVOURITES: FavouriteState = Object.freeze({
  signedIn: false,
  ids: [],
}) as FavouriteState;

async function readFavouriteIds(supabase: any, userId: string): Promise<string[]> {
  const { data, error } = await supabase
    .from("vehicle_favourites")
    .select("vehicle_id")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });
  if (error) {
    console.error("Error fetching favourites:", error);
    throw new Error("Failed to fetch favourites");
  }
  return (data ?? []).map((row: { vehicle_id: string }) => row.vehicle_id);
}

/**
 * Whether a user is signed in and which vehicles they saved. Never throws:
 * a failed session lookup renders signed out, a failed favourites query
 * renders every toggle unsaved.
 */
export async function getFavouriteState(): Promise<FavouriteState> {
  try {
    // vehicle_favourites is not in the generated Database types yet.
    const supabase = (await createClient()) as any;
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();
    if (error || !user) return SIGNED_OUT_FAVOURITES;
    try {
      return { signedIn: true, ids: await readFavouriteIds(supabase, user.id) };
    } catch (idsError) {
      unstable_rethrow(idsError);
      return { signedIn: true, ids: [] };
    }
  } catch (error) {
    unstable_rethrow(error);
    console.error("favourites: session lookup failed; rendering signed out", error);
    return SIGNED_OUT_FAVOURITES;
  }
}

/**
 * The user's favourite vehicles as card data, newest favourite first
 * (Requirement 18.6). Throws when the favourites or vehicles cannot be read.
 */
export async function getFavouriteVehicles(
  userId: string,
  now: Date = new Date(),
): Promise<VehicleListItem[]> {
  const supabase = (await createClient()) as any;
  const ids = await readFavouriteIds(supabase, userId);
  return getVehiclesByIds(ids, now);
}
