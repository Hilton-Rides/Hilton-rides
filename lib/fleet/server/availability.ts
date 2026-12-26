/**
 * Batched availability loader for the fleet listing (Requirements 15.6, 15.8).
 * One query per source (bookings, maintenance, vehicle status) covers every
 * vehicle id, so the cost does not grow with the number of vehicles.
 */
import "server-only";

import { createServiceRoleClient } from "@/lib/supabase/service";
import {
  BLOCKING_STATUSES,
  type BusyWindow,
  type Interval,
  type VehicleStatus,
} from "@/lib/availability/core";
import type { BookingStatus } from "@/lib/booking/types";
import { classifyAvailability } from "@/lib/fleet/availability-status";
import type { AvailabilityStatus } from "@/lib/fleet/types";

const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;
/** Maintenance records are whole calendar days in Africa/Lagos (UTC+1, no DST). */
const LAGOS_OFFSET = "+01:00";

/** Calendar day (YYYY-MM-DD) of an instant in Africa/Lagos. */
const lagosDay = (d: Date): string => new Date(d.getTime() + HOUR_MS).toISOString().slice(0, 10);

/**
 * Classify each vehicle's availability for `window`.
 * Returns a Map keyed by vehicle id; ids without a vehicle row are "unavailable".
 */
export async function getBatchAvailability(
  vehicleIds: readonly string[],
  window: Interval,
  now: Date = new Date(),
): Promise<Map<string, AvailabilityStatus>> {
  const result = new Map<string, AvailabilityStatus>();
  const ids = Array.from(new Set(vehicleIds));
  if (ids.length === 0) return result;

  // Service role: RLS hides other customers' bookings and maintenance records.
  // Only non-identifying BusyWindow fields are built from the rows.
  const supabase = createServiceRoleClient() as any;

  const [vehiclesRes, bookingsRes, maintenanceRes] = await Promise.all([
    supabase.from("vehicles").select("id, status").in("id", ids),
    supabase
      .from("bookings")
      .select("vehicle_id, status, occupied_start, occupied_end, hold_expires_at")
      .in("vehicle_id", ids)
      .in("status", Array.from(BLOCKING_STATUSES) as BookingStatus[])
      .lt("occupied_start", window.end.toISOString())
      .gt("occupied_end", window.start.toISOString()),
    supabase
      .from("maintenance_records")
      .select("vehicle_id, start_date, end_date")
      .in("vehicle_id", ids)
      .in("status", ["scheduled", "in_progress"])
      .lte("start_date", lagosDay(window.end))
      .gte("end_date", lagosDay(window.start)),
  ]);

  if (vehiclesRes.error) {
    console.error("Error fetching vehicle statuses:", vehiclesRes.error);
    throw new Error("Failed to fetch vehicle data");
  }
  if (bookingsRes.error) {
    console.error("Error fetching bookings:", bookingsRes.error);
    throw new Error("Failed to fetch booking data");
  }
  if (maintenanceRes.error) {
    console.error("Error fetching maintenance records:", maintenanceRes.error);
    throw new Error("Failed to fetch maintenance data");
  }

  const busy: BusyWindow[] = [];
  for (const b of bookingsRes.data ?? []) {
    busy.push({
      vehicleId: b.vehicle_id,
      kind: "booking",
      status: b.status,
      holdExpiresAt: b.hold_expires_at ? new Date(b.hold_expires_at) : null,
      start: new Date(b.occupied_start),
      end: new Date(b.occupied_end),
    });
  }
  for (const m of maintenanceRes.data ?? []) {
    busy.push({
      vehicleId: m.vehicle_id,
      kind: "maintenance",
      start: new Date(`${m.start_date}T00:00:00${LAGOS_OFFSET}`),
      // end_date is inclusive, so the half-open end is the start of the next day
      end: new Date(new Date(`${m.end_date}T00:00:00${LAGOS_OFFSET}`).getTime() + DAY_MS),
    });
  }

  const statusById = new Map<string, VehicleStatus>(
    (vehiclesRes.data ?? []).map((v: { id: string; status: VehicleStatus }) => [v.id, v.status]),
  );
  for (const id of ids) {
    const status = statusById.get(id);
    result.set(
      id,
      status ? classifyAvailability({ id, status }, busy, window, now) : "unavailable",
    );
  }
  return result;
}
