"use server";

/**
 * Public availability server action.
 * Returns only start/end/kind intervals (Requirement 7.7); expired holds are
 * already excluded by getBusyIntervals (Requirement 9.5).
 */
import { getBusyIntervals, toCalendarIntervals } from "@/lib/services/availability.service";
import type { PublicInterval } from "@/lib/availability/core";

export async function getPublicBusyIntervals(vehicleId: string): Promise<PublicInterval[]> {
  if (typeof vehicleId !== "string" || vehicleId.length === 0) return [];
  const now = new Date();
  const busy = await getBusyIntervals(vehicleId, now);
  return toCalendarIntervals(busy, now);
}
