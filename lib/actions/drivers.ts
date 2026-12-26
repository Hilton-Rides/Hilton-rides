/**
 * Driver Server Actions
 *
 * Server-side actions for driver management (admin only).
 * Requirements: 16.2, 16.3, 16.4, 16.6, 16.7
 */

"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { guardPermission } from "@/lib/auth/with-permission";
import type {
  Driver,
  DriverInsert,
  DriverUpdate,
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
 * Get All Drivers (Admin Only)
 * Retrieves all drivers with filtering
 * Requirements: 16.2
 */
export async function getAllDrivers(filters?: {
  searchTerm?: string;
  status?: "available" | "assigned" | "off_duty";
}): Promise<ActionResult<{ drivers: Driver[] }>> {
  try {
    const supabase = await createClient();

    const guard = await guardPermission("drivers.read", "getAllDrivers");
    if (!guard.ok) {
      return { success: false, error: guard.error };
    }


    // Build query
    let query = supabase
      .from("drivers")
      .select("*")
      .order("full_name", { ascending: true });

    // Apply status filter
    if (filters?.status) {
      query = query.eq("status", filters.status);
    }

    const { data: drivers, error: driversError } = await query;

    if (driversError) {
      console.error("Error fetching drivers:", driversError);
      return {
        success: false,
        error: "Failed to fetch drivers",
      };
    }

    // Apply search filter on client side if provided
    let filteredDrivers = drivers || [];
    if (filters?.searchTerm && filteredDrivers) {
      const searchLower = filters.searchTerm.toLowerCase();
      filteredDrivers = filteredDrivers.filter((driver: any) => {
        return (
          driver.full_name?.toLowerCase().includes(searchLower) ||
          driver.phone?.toLowerCase().includes(searchLower) ||
          driver.license_number?.toLowerCase().includes(searchLower)
        );
      });
    }

    return {
      success: true,
      data: { drivers: filteredDrivers },
    };
  } catch (error) {
    console.error("Unexpected error in getAllDrivers:", error);
    if (error instanceof Error) {
      return {
        success: false,
        error: error.message,
      };
    }
    return {
      success: false,
      error: "An unexpected error occurred while fetching drivers",
    };
  }
}

/**
 * Create Driver (Admin Only)
 * Creates a new driver profile
 * Requirements: 16.3, 16.4
 */
export async function createDriver(
  data: Omit<DriverInsert, "id" | "created_at" | "updated_at">,
): Promise<ActionResult<{ driver: Driver }>> {
  try {
    const supabase = await createClient();

    const guard = await guardPermission("drivers.create", "createDriver");
    if (!guard.ok) {
      return { success: false, error: guard.error };
    }


    // Check if phone or license number already exists
    const { data: existingDriver, error: checkError } = await supabase
      .from("drivers")
      .select("id")
      .or(`phone.eq.${data.phone},license_number.eq.${data.license_number}`)
      .maybeSingle();

    if (checkError) {
      console.error("Error checking existing driver:", checkError);
      return {
        success: false,
        error: "Failed to validate driver data",
      };
    }

    if (existingDriver) {
      return {
        success: false,
        error:
          "A driver with this phone number or license number already exists",
      };
    }

    // Create driver
    const { data: driver, error: createError } = await supabase
      .from("drivers")
      // @ts-ignore - Supabase type inference issue
      .insert(data)
      .select()
      .single<Driver>();

    if (createError || !driver) {
      console.error("Error creating driver:", createError);
      return {
        success: false,
        error: "Failed to create driver",
      };
    }

    revalidatePath("/admin/drivers");

    return {
      success: true,
      data: { driver },
    };
  } catch (error) {
    console.error("Unexpected error in createDriver:", error);
    if (error instanceof Error) {
      return {
        success: false,
        error: error.message,
      };
    }
    return {
      success: false,
      error: "An unexpected error occurred while creating the driver",
    };
  }
}

/**
 * Update Driver (Admin Only)
 * Updates an existing driver profile
 * Requirements: 16.3, 16.4, 16.6, 16.7
 */
export async function updateDriver(
  driverId: string,
  data: DriverUpdate,
): Promise<ActionResult<{ driver: Driver }>> {
  try {
    const supabase = await createClient();

    const guard = await guardPermission("drivers.update", "updateDriver");
    if (!guard.ok) {
      return { success: false, error: guard.error };
    }


    // Check if phone or license number already exists (excluding current driver)
    if (data.phone || data.license_number) {
      const conditions = [];
      if (data.phone) conditions.push(`phone.eq.${data.phone}`);
      if (data.license_number)
        conditions.push(`license_number.eq.${data.license_number}`);

      const { data: existingDriver, error: checkError } = await supabase
        .from("drivers")
        .select("id")
        .or(conditions.join(","))
        .neq("id", driverId)
        .maybeSingle();

      if (checkError) {
        console.error("Error checking existing driver:", checkError);
        return {
          success: false,
          error: "Failed to validate driver data",
        };
      }

      if (existingDriver) {
        return {
          success: false,
          error:
            "A driver with this phone number or license number already exists",
        };
      }
    }

    // Update driver
    const { data: driver, error: updateError } = await supabase
      .from("drivers")
      // @ts-ignore - Supabase type inference issue
      .update(data)
      .eq("id", driverId)
      .select()
      .single<Driver>();

    if (updateError || !driver) {
      console.error("Error updating driver:", updateError);
      return {
        success: false,
        error: "Failed to update driver",
      };
    }

    revalidatePath("/admin/drivers");
    revalidatePath("/admin/bookings");

    return {
      success: true,
      data: { driver },
    };
  } catch (error) {
    console.error("Unexpected error in updateDriver:", error);
    if (error instanceof Error) {
      return {
        success: false,
        error: error.message,
      };
    }
    return {
      success: false,
      error: "An unexpected error occurred while updating the driver",
    };
  }
}

/**
 * Delete Driver (Admin Only)
 * Deletes a driver profile
 * Requirements: 16.3
 */
export async function deleteDriver(driverId: string): Promise<ActionResult> {
  try {
    const supabase = await createClient();

    const guard = await guardPermission("drivers.delete", "deleteDriver");
    if (!guard.ok) {
      return { success: false, error: guard.error };
    }


    // Check if driver has active bookings
    const { data: activeBookings, error: bookingsError } = await supabase
      .from("bookings")
      .select("id")
      .eq("driver_id", driverId)
      .in("status", ["confirmed", "active"])
      .limit(1);

    if (bookingsError) {
      console.error("Error checking active bookings:", bookingsError);
      return {
        success: false,
        error: "Failed to validate driver deletion",
      };
    }

    if (activeBookings && activeBookings.length > 0) {
      return {
        success: false,
        error: "Cannot delete driver with active bookings",
      };
    }

    // Delete driver
    const { error: deleteError } = await supabase
      .from("drivers")
      .delete()
      .eq("id", driverId);

    if (deleteError) {
      console.error("Error deleting driver:", deleteError);
      return {
        success: false,
        error: "Failed to delete driver",
      };
    }

    revalidatePath("/admin/drivers");

    return {
      success: true,
    };
  } catch (error) {
    console.error("Unexpected error in deleteDriver:", error);
    if (error instanceof Error) {
      return {
        success: false,
        error: error.message,
      };
    }
    return {
      success: false,
      error: "An unexpected error occurred while deleting the driver",
    };
  }
}
