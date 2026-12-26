/**
 * Availability_Status classification (Requirements 15.1-15.7). Pure.
 * Reuses the Phase 1 Availability_Engine's isBlocking/overlaps.
 */
import {
  isBlocking,
  overlaps,
  type BusyWindow,
  type Interval,
  type VehicleStatus,
} from "@/lib/availability/core";
import type { AvailabilityStatus } from "./types";

export type { AvailabilityStatus } from "./types";

const DAY_MS = 24 * 3_600_000;

/** Customer-facing label for each Availability_Status. */
export const AVAILABILITY_LABELS: Readonly<Record<AvailabilityStatus, string>> = {
  available: "Available",
  booked: "Booked",
  in_maintenance: "In maintenance",
  unavailable: "Unavailable",
};

const validDate = (d: Date | null | undefined): d is Date =>
  d instanceof Date && !Number.isNaN(d.getTime());

/**
 * Window to evaluate (15.1, 15.2): the requested pickup/return when both are
 * valid and ordered, otherwise `now` to 24 hours later.
 */
export function selectAvailabilityWindow(
  pickupAt: Date | null | undefined,
  returnAt: Date | null | undefined,
  now: Date,
): Interval {
  if (validDate(pickupAt) && validDate(returnAt) && returnAt.getTime() > pickupAt.getTime()) {
    return { start: pickupAt, end: returnAt };
  }
  return { start: now, end: new Date(now.getTime() + DAY_MS) };
}

/**
 * Precedence: in_maintenance > booked > unavailable > available.
 * - in_maintenance: vehicle status Maintenance, or an overlapping maintenance period (15.3, 15.4).
 * - booked: an overlapping blocking booking or unexpired hold (15.5).
 * - unavailable: status Reserved/Rented, or an overlapping manual block (15.6).
 * When `v.id` is given, only that vehicle's windows are considered.
 */
export function classifyAvailability(
  v: { id?: string; status: VehicleStatus },
  busy: readonly BusyWindow[],
  window: Interval,
  now: Date,
): AvailabilityStatus {
  const relevant = busy.filter(
    (w) => (v.id === undefined || w.vehicleId === v.id) && isBlocking(w, now) && overlaps(window, w),
  );
  if (v.status === "maintenance" || relevant.some((w) => w.kind === "maintenance")) {
    return "in_maintenance";
  }
  if (relevant.some((w) => w.kind === "booking")) return "booked";
  if (v.status === "reserved" || v.status === "rented" || relevant.some((w) => w.kind === "blocked")) {
    return "unavailable";
  }
  return "available";
}
