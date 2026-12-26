"use server";

/**
 * Maintenance Server Actions
 * Requirements: 48.1-48.8
 */

import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import type {
  MaintenanceRecord,
  MaintenanceRecordInsert,
  MaintenanceRecordUpdate,
} from "@/types/database.types";

export type ActionResult<T = void> = {
  success: boolean;
  data?: T;
  error?: string;
};

/**
 * Get all maintenance records with optional filtering
 * Requirements: 48.1, 48.2
 */
export async function getAllMaintenanceRecords(filters?: {
  vehicleId?: string;
  status?: string;
}): Promise<ActionResult<{ records: MaintenanceRecord[] }>> {
  try {
    const supabase = await createClient();

    let query = supabase
      .from("maintenance_records")
      .select("*, vehicles(brand, model)")
      .order("start_date", { ascending: false });

    if (filters?.vehicleId) {
      query = query.eq("vehicle_id", filters.vehicleId);
    }

    if (filters?.status) {
      query = query.eq("status", filters.status);
    }

    const { data, error } = await query;

    if (error) {
      console.error("Error fetching maintenance records:", error);
      return { success: false, error: error.message };
    }

    return { success: true, data: { records: data || [] } };
  } catch (error) {
    console.error("Error in getAllMaintenanceRecords:", error);
    return { success: false, error: "Failed to fetch maintenance records" };
  }
}

/**
 * Create a new maintenance record
 * Requirements: 48.3, 48.4, 48.6, 48.7, 48.8
 */
export async function createMaintenanceRecord(
  data: Omit<MaintenanceRecordInsert, "id" | "created_at" | "updated_at">,
): Promise<ActionResult<MaintenanceRecord>> {
  try {
    const supabase = await createClient();

    // Check for conflicting bookings
    const { data: conflictingBookings, error: bookingError } = await supabase
      .from("bookings")
      .select("id")
      .eq("vehicle_id", data.vehicle_id)
      .in("status", ["confirmed", "active"])
      .or(
        `and(start_date.lte.${data.end_date},end_date.gte.${data.start_date})`,
      );

    if (bookingError) {
      console.error("Error checking bookings:", bookingError);
      return { success: false, error: "Failed to check booking conflicts" };
    }

    if (conflictingBookings && conflictingBookings.length > 0) {
      return {
        success: false,
        error:
          "Cannot schedule maintenance: Vehicle has existing bookings during this period",
      };
    }

    // Create maintenance record
    const { data: record, error } = await supabase
      .from("maintenance_records")
      // @ts-ignore - Supabase type inference issue
      .insert(data)
      .select()
      .single();

    if (error) {
      console.error("Error creating maintenance record:", error);
      return { success: false, error: error.message };
    }

    // Mark vehicle as unavailable during maintenance
    if (data.status === "scheduled" || data.status === "in_progress") {
      await supabase
        .from("vehicles")
        // @ts-ignore - Supabase type inference issue
        .update({ is_available: false })
        .eq("id", data.vehicle_id);
    }

    revalidatePath("/admin/maintenance");
    revalidatePath("/admin/vehicles");

    return { success: true, data: record };
  } catch (error) {
    console.error("Error in createMaintenanceRecord:", error);
    return { success: false, error: "Failed to create maintenance record" };
  }
}

/**
 * Update a maintenance record
 * Requirements: 48.5
 */
export async function updateMaintenanceRecord(
  id: string,
  data: MaintenanceRecordUpdate,
): Promise<ActionResult<MaintenanceRecord>> {
  try {
    const supabase = await createClient();

    // Get current record
    const { data: currentRecord } = await supabase
      .from("maintenance_records")
      .select("*")
      .eq("id", id)
      .single();

    if (!currentRecord) {
      return { success: false, error: "Maintenance record not found" };
    }

    // If dates are being updated, check for conflicts
    if (data.start_date || data.end_date) {
      // @ts-ignore - Supabase type inference issue
      const startDate = data.start_date || currentRecord.start_date;
      // @ts-ignore - Supabase type inference issue
      const endDate = data.end_date || currentRecord.end_date;

      const { data: conflictingBookings } = await supabase
        .from("bookings")
        .select("id")
        // @ts-ignore - Supabase type inference issue
        .eq("vehicle_id", currentRecord.vehicle_id)
        .in("status", ["confirmed", "active"])
        .or(`and(start_date.lte.${endDate},end_date.gte.${startDate})`);

      if (conflictingBookings && conflictingBookings.length > 0) {
        return {
          success: false,
          error: "Cannot update: Vehicle has bookings during this period",
        };
      }
    }

    // Update record
    const { data: record, error } = await supabase
      .from("maintenance_records")
      // @ts-ignore - Supabase type inference issue
      .update(data)
      .eq("id", id)
      .select()
      .single();

    if (error) {
      console.error("Error updating maintenance record:", error);
      return { success: false, error: error.message };
    }

    // Update vehicle availability if status changed
    if (data.status === "completed" || data.status === "cancelled") {
      // Check if there are other active maintenance records
      const { data: otherRecords } = await supabase
        .from("maintenance_records")
        .select("id")
        // @ts-ignore - Supabase type inference issue
        .eq("vehicle_id", currentRecord.vehicle_id)
        .in("status", ["scheduled", "in_progress"])
        .neq("id", id);

      // Only mark as available if no other active maintenance
      if (!otherRecords || otherRecords.length === 0) {
        await supabase
          .from("vehicles")
          // @ts-ignore - Supabase type inference issue
          .update({ is_available: true })
          // @ts-ignore - Supabase type inference issue
          .eq("id", currentRecord.vehicle_id);
      }
    }

    revalidatePath("/admin/maintenance");
    revalidatePath("/admin/vehicles");

    return { success: true, data: record };
  } catch (error) {
    console.error("Error in updateMaintenanceRecord:", error);
    return { success: false, error: "Failed to update maintenance record" };
  }
}

/**
 * Delete a maintenance record
 * Requirements: 48.5
 */
export async function deleteMaintenanceRecord(
  id: string,
): Promise<ActionResult> {
  try {
    const supabase = await createClient();

    // Get record to check vehicle
    const { data: record } = await supabase
      .from("maintenance_records")
      .select("vehicle_id, status")
      .eq("id", id)
      .single();

    if (!record) {
      return { success: false, error: "Maintenance record not found" };
    }

    const { error } = await supabase
      .from("maintenance_records")
      .delete()
      .eq("id", id);

    if (error) {
      console.error("Error deleting maintenance record:", error);
      return { success: false, error: error.message };
    }

    // Check if vehicle should be marked available
    // @ts-ignore - Supabase type inference issue
    if (record.status === "scheduled" || record.status === "in_progress") {
      const { data: otherRecords } = await supabase
        .from("maintenance_records")
        .select("id")
        // @ts-ignore - Supabase type inference issue
        .eq("vehicle_id", record.vehicle_id)
        .in("status", ["scheduled", "in_progress"]);

      if (!otherRecords || otherRecords.length === 0) {
        await supabase
          .from("vehicles")
          // @ts-ignore - Supabase type inference issue
          .update({ is_available: true })
          // @ts-ignore - Supabase type inference issue
          .eq("id", record.vehicle_id);
      }
    }

    revalidatePath("/admin/maintenance");
    revalidatePath("/admin/vehicles");

    return { success: true };
  } catch (error) {
    console.error("Error in deleteMaintenanceRecord:", error);
    return { success: false, error: "Failed to delete maintenance record" };
  }
}
