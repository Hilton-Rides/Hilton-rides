/**
 * Vehicle Slug Service
 * 
 * Server-side service for managing vehicle slugs.
 * Handles slug generation, backfilling, and uniqueness management.
 * Validates: Requirements 5.7, 5.8, 5.11
 */

"use server";

import type { SupabaseClient } from "@supabase/supabase-js";
import { createServiceRoleClient } from "@/lib/supabase/service";
import { generateVehicleSlug } from "@/lib/utils/slugify";
import {
  decideSlugRoute,
  isUuid,
  type SlugRouteDecision,
} from "@/lib/utils/vehicle-route";
import type {
  Vehicle,
  VehicleCategory,
  VehicleSlug,
} from "@/types/database.types";

/** Vehicle row joined with its category, as returned by slug resolution. */
export type VehicleWithCategory = Vehicle & {
  vehicle_categories: Pick<VehicleCategory, "id" | "name" | "slug"> | null;
};

/**
 * The generated Database type does not satisfy the supabase-js schema
 * constraint (no Relationships), so typed table builders resolve to never.
 * Use an untyped client and give every query an explicit row type instead of any.
 */
function getClient(): SupabaseClient {
  return createServiceRoleClient() as unknown as SupabaseClient;
}

type SlugOnly = Pick<VehicleSlug, "slug">;
type VehicleNames = Pick<Vehicle, "id" | "brand" | "model">;

export type VehicleRouteResult =
  | { status: "found"; vehicle: VehicleWithCategory }
  | Exclude<SlugRouteDecision, { status: "found" }>;

/**
 * Backfills slugs for all existing vehicles that don't have one.
 * Creates entries in vehicle_slugs and updates the current_slug column.
 * 
 * This function is idempotent - running it multiple times is safe.
 */
export async function backfillVehicleSlugs(): Promise<{
  success: boolean;
  processed: number;
  errors: string[];
}> {
  const supabase = getClient();
  const errors: string[] = [];
  
  try {
    // Fetch all vehicles
    const { data: vehicles, error: fetchError } = await supabase
      .from("vehicles")
      .select("id, brand, model")
      .returns<VehicleNames[]>();
    
    if (fetchError) {
      return {
        success: false,
        processed: 0,
        errors: [fetchError.message]
      };
    }
    
    if (!vehicles || vehicles.length === 0) {
      return {
        success: true,
        processed: 0,
        errors: []
      };
    }
    
    // Get all existing slugs to ensure uniqueness
    const { data: existingSlugs, error: slugFetchError } = await supabase
      .from("vehicle_slugs")
      .select("slug")
    .returns<SlugOnly[]>();
    
    if (slugFetchError) {
      return {
        success: false,
        processed: 0,
        errors: [slugFetchError.message]
      };
    }
    
    const existingSlugSet = new Set(existingSlugs?.map(s => s.slug) || []);
    
    // Process each vehicle
    for (const vehicle of vehicles) {
      try {
        // Generate a unique slug
        const newSlug = generateVehicleSlug(
          vehicle.brand, 
          vehicle.model, 
          existingSlugSet
        );
        
        // Insert into vehicle_slugs
        const { error: insertError } = await supabase
          .from("vehicle_slugs")
          .insert({
            slug: newSlug,
            vehicle_id: vehicle.id,
            is_current: true
          });
        
        if (insertError) {
          // Check if it's a duplicate key error (already processed)
          if (insertError.code === '23505') {
            // Already has a slug, skip
            existingSlugSet.add(newSlug);
            continue;
          }
          errors.push(`Vehicle ${vehicle.id}: ${insertError.message}`);
          continue;
        }
        
        // Update the vehicle's current_slug
        const { error: updateError } = await supabase
          .from("vehicles")
          .update({ current_slug: newSlug })
          .eq("id", vehicle.id);
        
        if (updateError) {
          errors.push(`Vehicle ${vehicle.id}: ${updateError.message}`);
          continue;
        }
        
        // Add to existing set for subsequent vehicles
        existingSlugSet.add(newSlug);
        
      } catch (vehicleError) {
        errors.push(`Vehicle ${vehicle.id}: ${(vehicleError as Error).message}`);
      }
    }
    
    return {
      success: errors.length === 0,
      processed: vehicles.length,
      errors
    };
    
  } catch (error) {
    return {
      success: false,
      processed: 0,
      errors: [(error as Error).message]
    };
  }
}

/**
 * Generates a slug for a new vehicle and ensures uniqueness.
 * Also updates the vehicle_slugs table.
 * 
 * @param vehicleId - The UUID of the vehicle
 * @param brand - The vehicle brand
 * @param model - The vehicle model
 * @returns The generated slug
 */
export async function generateSlugForVehicle(
  vehicleId: string,
  brand: string,
  model: string
): Promise<string> {
  const supabase = getClient();
  
  // Get all existing slugs
  const { data: existingSlugs } = await supabase
    .from("vehicle_slugs")
    .select("slug")
    .returns<SlugOnly[]>();
  
  const existingSlugSet = new Set(existingSlugs?.map(s => s.slug) || []);
  
  // Generate unique slug
  const newSlug = generateVehicleSlug(brand, model, existingSlugSet);
  
  // Insert into vehicle_slugs
  await supabase
    .from("vehicle_slugs")
    .insert({
      slug: newSlug,
      vehicle_id: vehicleId,
      is_current: true
    });
  
  // Update vehicle's current_slug
  await supabase
    .from("vehicles")
    .update({ current_slug: newSlug })
    .eq("id", vehicleId);
  
  return newSlug;
}

/**
 * Changes a vehicle's slug, preserving the old one for redirects.
 * 
 * @param vehicleId - The UUID of the vehicle
 * @param newSlug - The new slug to set
 * @returns Success status
 */
export async function changeVehicleSlug(
  vehicleId: string,
  newSlug: string
): Promise<{ success: boolean; error?: string }> {
  const supabase = getClient();
  
  try {
    // Mark current slug as not current
    await supabase
      .from("vehicle_slugs")
      .update({ is_current: false })
      .eq("vehicle_id", vehicleId)
      .eq("is_current", true);
    
    // Insert new slug as current
    const { error: insertError } = await supabase
      .from("vehicle_slugs")
      .insert({
        slug: newSlug,
        vehicle_id: vehicleId,
        is_current: true
      });
    
    if (insertError) {
      return { success: false, error: insertError.message };
    }
    
    // Update vehicle's current_slug
    const { error: updateError } = await supabase
      .from("vehicles")
      .update({ current_slug: newSlug })
      .eq("id", vehicleId);
    
    if (updateError) {
      return { success: false, error: updateError.message };
    }
    
    return { success: true };
    
  } catch (error) {
    return { success: false, error: (error as Error).message };
  }
}

/**
 * Resolves a vehicle by slug, returning the vehicle or redirect info.
 * Uses the service-role client so inactive vehicles can be told apart from
 * slugs that never existed (410 vs 404). Only non-inactive vehicles are ever
 * returned in `vehicle`.
 *
 * @param slug - The slug to resolve
 */
export async function resolveVehicleBySlug(
  slug: string,
): Promise<VehicleRouteResult> {
  const supabase = getClient();

  const { data: current } = await supabase
    .from("vehicles")
    .select("*, vehicle_categories (id, name, slug)")
    .eq("current_slug", slug)
    .maybeSingle<VehicleWithCategory>();

  if (!current) {
    const { data: slugRow } = await supabase
      .from("vehicle_slugs")
      .select("vehicle_id, is_current")
      .eq("slug", slug)
      .maybeSingle<Pick<VehicleSlug, "vehicle_id" | "is_current">>();

    if (slugRow) {
      const { data: owner } = await supabase
        .from("vehicles")
        .select("*, vehicle_categories (id, name, slug)")
        .eq("id", slugRow.vehicle_id)
        .maybeSingle<VehicleWithCategory>();

      if (owner) {
        const decision = decideSlugRoute({
          currentMatch: null,
          historical: {
            status: owner.status,
            currentSlug: owner.current_slug,
            slugIsCurrent: slugRow.is_current,
          },
        });
        return decision.status === "found"
          ? { status: "found", vehicle: owner }
          : decision;
      }
    }
    return { status: "notFound" };
  }

  const decision = decideSlugRoute({
    currentMatch: { status: current.status },
    historical: null,
  });
  return decision.status === "found"
    ? { status: "found", vehicle: current }
    : decision;
}

/**
 * Finds the current slug for a vehicle id (used by the legacy
 * `/vehicles/{id}` route). Returns notFound when the vehicle has no slug.
 */
export async function getCurrentSlugForVehicleId(
  vehicleId: string,
): Promise<{ status: "found"; slug: string } | { status: "notFound" }> {
  if (!isUuid(vehicleId)) return { status: "notFound" };

  const supabase = getClient();

  const { data: vehicle } = await supabase
    .from("vehicles")
    .select("current_slug")
    .eq("id", vehicleId)
    .maybeSingle<Pick<Vehicle, "current_slug">>();

  if (vehicle?.current_slug) {
    return { status: "found", slug: vehicle.current_slug };
  }

  const { data: slugRow } = await supabase
    .from("vehicle_slugs")
    .select("slug")
    .eq("vehicle_id", vehicleId)
    .eq("is_current", true)
    .maybeSingle<Pick<VehicleSlug, "slug">>();

  return slugRow ? { status: "found", slug: slugRow.slug } : { status: "notFound" };
}

/**
 * Gets all slugs for a vehicle (current and historical).
 * 
 * @param vehicleId - The UUID of the vehicle
 * @returns Array of slug records
 */
export async function getVehicleSlugs(
  vehicleId: string
): Promise<{ slug: string; isCurrent: boolean }[]> {
  const supabase = getClient();
  
  const { data } = await supabase
    .from("vehicle_slugs")
    .select("slug, is_current")
    .eq("vehicle_id", vehicleId)
    .order("created_at", { ascending: true })
    .returns<Pick<VehicleSlug, "slug" | "is_current">[]>();
  
  return (data || []).map(s => ({
    slug: s.slug,
    isCurrent: s.is_current
  }));
}