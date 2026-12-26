/**
 * Vehicle Server Actions
 *
 * Server-side actions for vehicle CRUD operations and filtering.
 * Requirements: 12.3, 12.9
 */

"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { guardPermission } from "@/lib/auth/with-permission";
import {
  VehicleSchema,
  VehicleFilterSchema,
  type VehicleInput,
  type VehicleFilterInput,
} from "@/lib/validations/vehicle.schema";
import type {
  Vehicle,
  VehicleInsert,
  VehicleUpdate,
} from "@/types/database.types";

/**
 * Action result type for consistent error handling
 */
type ActionResult<T = void> = {
  success: boolean;
  error?: string;
  data?: T;
};

/**
 * Options for vehicle list queries. `includeInactive` is for staff screens and
 * requires the `vehicles.read` permission.
 */
type VehicleQueryOptions = { includeInactive?: boolean };

/**
 * Get Vehicles Action
 * Retrieves vehicles with optional filtering support
 * Requirements: 12.3
 */
export async function getVehicles(
  filters?: VehicleFilterInput,
  options: VehicleQueryOptions = {},
): Promise<ActionResult<Vehicle[]>> {
  try {
    const supabase = await createClient();

    if (options.includeInactive) {
      const guard = await guardPermission("vehicles.read", "getVehicles");
      if (!guard.ok) {
        return { success: false, error: guard.error };
      }
    }

    // Start building query
    let query = supabase
      .from("vehicles")
      .select("*")
      .order("created_at", { ascending: false });

    // Public queries never return inactive vehicles (Requirement 5.14)
    if (!options.includeInactive) {
      query = query.neq("status", "inactive");
    }

    // Apply filters if provided
    if (filters) {
      const validatedFilters = VehicleFilterSchema.parse(filters);

      if (validatedFilters.brand) {
        query = query.ilike("brand", `%${validatedFilters.brand}%`);
      }

      if (validatedFilters.type) {
        query = query.eq("type", validatedFilters.type);
      }

      if (validatedFilters.transmission) {
        query = query.eq("transmission", validatedFilters.transmission);
      }

      if (validatedFilters.minPrice !== undefined) {
        query = query.gte("price_per_day", validatedFilters.minPrice);
      }

      if (validatedFilters.maxPrice !== undefined) {
        query = query.lte("price_per_day", validatedFilters.maxPrice);
      }

      if (validatedFilters.minPassengers !== undefined) {
        query = query.gte("passengers", validatedFilters.minPassengers);
      }

      if (validatedFilters.maxPassengers !== undefined) {
        query = query.lte("passengers", validatedFilters.maxPassengers);
      }

      if (validatedFilters.isAvailable !== undefined) {
        query = query.eq("is_available", validatedFilters.isAvailable);
      }

      if (validatedFilters.isFeatured !== undefined) {
        query = query.eq("is_featured", validatedFilters.isFeatured);
      }

      if (validatedFilters.searchQuery) {
        query = query.or(
          `brand.ilike.%${validatedFilters.searchQuery}%,model.ilike.%${validatedFilters.searchQuery}%`,
        );
      }
    }

    const { data, error } = await query;

    if (error) {
      return {
        success: false,
        error: error.message,
      };
    }

    return {
      success: true,
      data: data || [],
    };
  } catch (error) {
    if (error instanceof Error) {
      return {
        success: false,
        error: error.message,
      };
    }
    return {
      success: false,
      error: "An unexpected error occurred",
    };
  }
}

/**
 * Get Vehicle By ID Action
 * Retrieves a single vehicle with reviews and ratings
 * Requirements: 12.3
 */
export async function getVehicleById(
  id: string,
): Promise<
  ActionResult<
    Vehicle & { reviews?: any[]; averageRating?: number; reviewCount?: number }
  >
> {
  try {
    const supabase = await createClient();

    // Fetch vehicle
    const { data: vehicle, error: vehicleError } = await supabase
      .from("vehicles")
      .select("*")
      .eq("id", id)
      .neq("status", "inactive") // Requirement 5.14
      .maybeSingle<Vehicle>();

    if (vehicleError) {
      return {
        success: false,
        error: vehicleError.message,
      };
    }

    if (!vehicle) {
      return {
        success: false,
        error: "Vehicle not found",
      };
    }

    // Fetch reviews for this vehicle
    const { data: reviews, error: reviewsError } = await supabase
      .from("reviews")
      .select("*, profiles(full_name)")
      .eq("vehicle_id", id)
      .order("created_at", { ascending: false });

    if (reviewsError) {
      // Don't fail if reviews fetch fails, just return vehicle without reviews
      return {
        success: true,
        data: vehicle,
      };
    }

    // Calculate average rating
    const averageRating =
      reviews && reviews.length > 0
        ? reviews.reduce((sum, review) => sum + (review as any).rating, 0) /
          reviews.length
        : 0;

    return {
      success: true,
      data: {
        ...(vehicle as any),
        reviews: reviews || [],
        averageRating,
        reviewCount: reviews?.length || 0,
      },
    };
  } catch (error) {
    if (error instanceof Error) {
      return {
        success: false,
        error: error.message,
      };
    }
    return {
      success: false,
      error: "An unexpected error occurred",
    };
  }
}

/**
 * Create Vehicle Action
 * Creates a new vehicle (admin only)
 * Requirements: 12.9
 */
export async function createVehicle(
  input: VehicleInput,
): Promise<ActionResult<{ vehicleId: string }>> {
  try {
    // Validate input
    const validatedData = VehicleSchema.parse(input);

    const supabase = await createClient();

    const guard = await guardPermission("vehicles.create", "createVehicle");
    if (!guard.ok) {
      return { success: false, error: guard.error };
    }


    // Create vehicle record
    const vehicleData: VehicleInsert = {
      brand: validatedData.brand,
      model: validatedData.model,
      year: validatedData.year,
      type: validatedData.type,
      passengers: validatedData.passengers,
      transmission: validatedData.transmission,
      price_per_day: validatedData.price_per_day,
      description: validatedData.description || null,
      specifications: validatedData.specifications || {},
      is_featured: validatedData.is_featured || false,
      is_available:
        validatedData.is_available !== undefined
          ? validatedData.is_available
          : true,
    };

    const { data, error } = await supabase
      .from("vehicles")
      .insert(vehicleData as any)
      .select()
      .single<Vehicle>();

    if (error) {
      return {
        success: false,
        error: error.message,
      };
    }

    if (!data) {
      return {
        success: false,
        error: "Failed to create vehicle",
      };
    }

    revalidatePath("/admin/vehicles");
    revalidatePath("/vehicles");

    return {
      success: true,
      data: { vehicleId: (data as any).id },
    };
  } catch (error) {
    if (error instanceof Error) {
      return {
        success: false,
        error: error.message,
      };
    }
    return {
      success: false,
      error: "An unexpected error occurred",
    };
  }
}

/**
 * Update Vehicle Action
 * Updates an existing vehicle (admin only)
 * Requirements: 12.9
 */
export async function updateVehicle(
  id: string,
  input: Partial<VehicleInput>,
): Promise<ActionResult> {
  try {
    // Validate input (partial schema)
    const validatedData = VehicleSchema.partial().parse(input);

    const supabase = await createClient();

    const guard = await guardPermission("vehicles.update", "updateVehicle");
    if (!guard.ok) {
      return { success: false, error: guard.error };
    }


    // Build update data
    const updateData: Partial<VehicleUpdate> = {};

    if (validatedData.brand !== undefined)
      updateData.brand = validatedData.brand;
    if (validatedData.model !== undefined)
      updateData.model = validatedData.model;
    if (validatedData.year !== undefined) updateData.year = validatedData.year;
    if (validatedData.type !== undefined) updateData.type = validatedData.type;
    if (validatedData.passengers !== undefined)
      updateData.passengers = validatedData.passengers;
    if (validatedData.transmission !== undefined)
      updateData.transmission = validatedData.transmission;
    if (validatedData.price_per_day !== undefined)
      updateData.price_per_day = validatedData.price_per_day;
    if (validatedData.description !== undefined)
      updateData.description = validatedData.description;
    if (validatedData.specifications !== undefined)
      updateData.specifications = validatedData.specifications;
    if (validatedData.is_featured !== undefined)
      updateData.is_featured = validatedData.is_featured;
    if (validatedData.is_available !== undefined)
      updateData.is_available = validatedData.is_available;

    // Update vehicle record
    const result = await (supabase as any)
      .from("vehicles")
      .update(updateData)
      .eq("id", id);
    const { error } = result;

    if (error) {
      return {
        success: false,
        error: error.message,
      };
    }

    revalidatePath("/admin/vehicles");
    revalidatePath("/vehicles");
    revalidatePath(`/vehicles/${id}`);

    return {
      success: true,
    };
  } catch (error) {
    if (error instanceof Error) {
      return {
        success: false,
        error: error.message,
      };
    }
    return {
      success: false,
      error: "An unexpected error occurred",
    };
  }
}

/**
 * Delete Vehicle Action
 * Soft deletes a vehicle by marking it as unavailable (admin only)
 * Also removes vehicle images from storage
 * Requirements: 12.9
 */
export async function deleteVehicle(id: string): Promise<ActionResult> {
  try {
    const supabase = await createClient();

    const guard = await guardPermission("vehicles.delete", "deleteVehicle");
    if (!guard.ok) {
      return { success: false, error: guard.error };
    }


    // Check for active bookings
    const { data: activeBookings } = await supabase
      .from("bookings")
      .select("id")
      .eq("vehicle_id", id)
      .in("status", ["confirmed", "active"])
      .limit(1);

    if (activeBookings && activeBookings.length > 0) {
      return {
        success: false,
        error: "Cannot delete vehicle with active bookings",
      };
    }

    // Get vehicle images to delete from storage
    const { data: images } = await supabase
      .from("vehicle_images")
      .select("image_url")
      .eq("vehicle_id", id);

    // Delete images from storage
    if (images && images.length > 0) {
      const { deleteVehicleImages } = await import("@/lib/utils/storage");

      // Extract storage paths from URLs
      const imagePaths = images
        .map((img: any) => {
          const url = img.image_url;
          // Extract path after the bucket name in the URL
          const match = url.match(/vehicle-images\/(.+)$/);
          return match ? match[1] : "";
        })
        .filter(Boolean);

      if (imagePaths.length > 0) {
        await deleteVehicleImages(imagePaths);
      }
    }

    // Delete image records from database
    await supabase.from("vehicle_images").delete().eq("vehicle_id", id);

    // Soft delete: mark as unavailable instead of actual deletion
    const updateData: VehicleUpdate = { is_available: false };
    const result = await (supabase as any)
      .from("vehicles")
      .update(updateData)
      .eq("id", id);
    const { error } = result;

    if (error) {
      return {
        success: false,
        error: error.message,
      };
    }

    revalidatePath("/admin/vehicles");
    revalidatePath("/vehicles");

    return {
      success: true,
    };
  } catch (error) {
    if (error instanceof Error) {
      return {
        success: false,
        error: error.message,
      };
    }
    return {
      success: false,
      error: "An unexpected error occurred",
    };
  }
}
