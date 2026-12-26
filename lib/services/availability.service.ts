/**
 * Availability Service
 * Timestamp-aware availability checks over half-open Occupied_Windows.
 * Pure logic lives in `lib/availability/core.ts` and is re-exported here.
 * Requirements: 7.1, 7.2, 7.3, 7.4, 7.5, 7.6, 7.7, 45.6
 */

import { createClient } from "@/lib/supabase/server";
import { createServiceRoleClient } from "@/lib/supabase/service";
import {
  BLOCKING_STATUSES,
  DEFAULT_BUFFER_MINUTES,
  isBlocking,
  occupiedWindow,
  overlaps,
  type BusyWindow,
} from "@/lib/availability/core";
import type { BookingStatus } from "@/lib/booking/types";

export {
  BLOCKING_STATUSES,
  DEFAULT_BUFFER_MINUTES,
  filterAvailable,
  isBlocking,
  occupiedWindow,
  overlaps,
  toCalendarIntervals,
} from "@/lib/availability/core";
export type {
  AvailabilityVehicle,
  BusyKind,
  BusyWindow,
  Interval,
  PublicInterval,
  SearchRequest,
} from "@/lib/availability/core";

const DAY_MS = 24 * 60 * 60 * 1000;
/** Maintenance records are whole calendar days in Africa/Lagos (UTC+1, no DST). */
const LAGOS_OFFSET = "+01:00";

function maintenanceInterval(startDate: string, endDate: string): { start: Date; end: Date } {
  const start = new Date(`${startDate}T00:00:00${LAGOS_OFFSET}`);
  // end_date is inclusive, so the half-open end is the start of the next day
  const end = new Date(new Date(`${endDate}T00:00:00${LAGOS_OFFSET}`).getTime() + DAY_MS);
  return { start, end };
}

/**
 * Default pickup/return times for date-only input, matching the migration 008
 * backfill: 09:00 and 18:00 Africa/Lagos.
 */
export function dateOnlyToWindow(startDate: Date, endDate: Date): { pickupAt: Date; returnAt: Date } {
  const day = (d: Date) => d.toISOString().split("T")[0];
  return {
    pickupAt: new Date(`${day(startDate)}T09:00:00${LAGOS_OFFSET}`),
    returnAt: new Date(`${day(endDate)}T18:00:00${LAGOS_OFFSET}`),
  };
}

/**
 * Get every busy interval for a vehicle: blocking bookings (their stored
 * Occupied_Window) and scheduled/in-progress maintenance. Expired holds are
 * excluded so availability is correct before the expiry cron runs.
 * Replaces the whole-date `getBlockedDates`.
 */
export async function getBusyIntervals(
  vehicleId: string,
  now: Date = new Date(),
): Promise<BusyWindow[]> {
  // Service role: RLS lets a customer see only their own bookings and hides
  // maintenance records, so a session client would miss other customers' holds.
  // Only non-identifying BusyWindow fields are built from the rows.
  const supabase = createServiceRoleClient();
  const busy: BusyWindow[] = [];

  const { data: bookings, error: bookingsError } = await (supabase as any)
    .from("bookings")
    .select("vehicle_id, status, occupied_start, occupied_end, hold_expires_at")
    .eq("vehicle_id", vehicleId)
    .in("status", Array.from(BLOCKING_STATUSES) as BookingStatus[]);

  if (bookingsError) {
    console.error("Error fetching bookings:", bookingsError);
    throw new Error("Failed to fetch booking data");
  }

  for (const b of bookings ?? []) {
    busy.push({
      vehicleId: b.vehicle_id,
      kind: "booking",
      status: b.status,
      holdExpiresAt: b.hold_expires_at ? new Date(b.hold_expires_at) : null,
      start: new Date(b.occupied_start),
      end: new Date(b.occupied_end),
    });
  }

  const { data: maintenance, error: maintenanceError } = await (supabase as any)
    .from("maintenance_records")
    .select("start_date, end_date")
    .eq("vehicle_id", vehicleId)
    .in("status", ["scheduled", "in_progress"]);

  if (maintenanceError) {
    console.error("Error fetching maintenance records:", maintenanceError);
    throw new Error("Failed to fetch maintenance data");
  }

  for (const m of maintenance ?? []) {
    busy.push({ vehicleId, kind: "maintenance", ...maintenanceInterval(m.start_date, m.end_date) });
  }

  return busy.filter((w) => isBlocking(w, now));
}

/**
 * Check whether a vehicle is free for a rental window (pickup to return),
 * applying the vehicle's buffer. Requirements: 7.1, 7.2
 */
export async function checkAvailability(
  vehicleId: string,
  pickupAt: Date,
  returnAt: Date,
  now: Date = new Date(),
): Promise<boolean> {
  const supabase = await createClient();

  const { data: vehicle, error: vehicleError } = await (supabase as any)
    .from("vehicles")
    .select("buffer_minutes")
    .eq("id", vehicleId)
    .single();

  if (vehicleError) {
    console.error("Error fetching vehicle buffer:", vehicleError);
    throw new Error("Failed to check vehicle availability");
  }

  const occupied = occupiedWindow(
    { pickupAt, returnAt },
    vehicle?.buffer_minutes ?? DEFAULT_BUFFER_MINUTES,
  );
  const busy = await getBusyIntervals(vehicleId, now);
  return !busy.some((w) => overlaps(occupied, w));
}

/**
 * Pre-check before booking creation. The GiST exclusion constraint remains the
 * authority; this verifies availability and that the vehicle exists and is
 * bookable first. Requirements: 45.6
 */
export async function preventDoubleBooking(
  vehicleId: string,
  pickupAt: Date,
  returnAt: Date,
): Promise<boolean> {
  const supabase = await createClient();

  const isAvailable = await checkAvailability(vehicleId, pickupAt, returnAt);
  if (!isAvailable) {
    return false;
  }

  const { data: vehicle, error: vehicleError } = await (supabase as any)
    .from("vehicles")
    .select("id, is_available")
    .eq("id", vehicleId)
    .single();

  if (vehicleError || !vehicle) {
    console.error("Error fetching vehicle:", vehicleError);
    return false;
  }

  return !!vehicle.is_available;
}
