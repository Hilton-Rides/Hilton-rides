/**
 * Availability engine pure core (no I/O).
 * Requirements: 7.1, 7.2, 7.3, 7.4, 7.5, 7.6, 7.7
 *
 * All intervals are half-open: [start, end). Two intervals that merely touch
 * (a.end === b.start) do not overlap.
 */
import type { BookingStatus, RentalWindow } from "@/lib/booking/types";

/** Buffer applied when neither the vehicle nor settings supply one (matches bookings.buffer_minutes default). */
export const DEFAULT_BUFFER_MINUTES = 60;

/** Statuses that hold a vehicle. Matches no_overlapping_bookings in migration 008. */
export const BLOCKING_STATUSES: ReadonlySet<BookingStatus> = new Set<BookingStatus>([
  "pending",
  "awaiting_payment",
  "confirmed",
  "assigned",
  "active",
  "in_progress",
]);

/** Statuses whose hold can expire (Requirement 9.5). */
const HOLD_STATUSES: ReadonlySet<BookingStatus> = new Set<BookingStatus>([
  "pending",
  "awaiting_payment",
]);

export interface Interval {
  start: Date;
  end: Date;
}

export type BusyKind = "booking" | "maintenance" | "blocked";

/**
 * A period during which a vehicle is busy. `start`/`end` is the Occupied_Window
 * (already buffered for bookings, as stored in occupied_start/occupied_end).
 */
export interface BusyWindow extends Interval {
  vehicleId: string;
  kind: BusyKind;
  /** Booking status; only meaningful for kind "booking". */
  status?: BookingStatus;
  /** Hold expiry; only meaningful for pending/awaiting_payment bookings. */
  holdExpiresAt?: Date | null;
  // Identifying fields. They exist on the internal type only and must never
  // reach a public calendar (see toCalendarIntervals).
  bookingId?: string;
  customerId?: string;
  reference?: string;
}

export interface PublicInterval {
  start: Date;
  end: Date;
  kind: BusyKind;
}

export type VehicleStatus = "available" | "reserved" | "rented" | "maintenance" | "inactive";

export interface AvailabilityVehicle {
  id: string;
  status: VehicleStatus;
  /** Per-vehicle buffer override in minutes (vehicles.buffer_minutes). */
  bufferMinutes?: number | null;
  categoryId?: string | null;
  passengers?: number;
  luggageCapacity?: number | null;
  fuelType?: string | null;
  airConditioning?: boolean | null;
  selfDriveAvailable?: boolean | null;
  chauffeurAvailable?: boolean | null;
}

export interface SearchRequest extends RentalWindow {
  categoryId?: string;
  minPassengers?: number;
  minLuggage?: number;
  fuelType?: string;
  airConditioning?: boolean;
  requireSelfDrive?: boolean;
  requireChauffeur?: boolean;
  /** Fallback buffer when a vehicle has no override. Defaults to DEFAULT_BUFFER_MINUTES. */
  defaultBufferMinutes?: number;
}

const MINUTE_MS = 60_000;

/** Rental window extended by the buffer on both sides (Requirement 7.1). */
export function occupiedWindow(w: RentalWindow, bufferMin: number): Interval {
  const buffer = Math.max(0, bufferMin) * MINUTE_MS;
  return {
    start: new Date(w.pickupAt.getTime() - buffer),
    end: new Date(w.returnAt.getTime() + buffer),
  };
}

/** Half-open overlap: a.start < b.end && b.start < a.end (Requirement 7.3). */
export function overlaps(a: Interval, b: Interval): boolean {
  return a.start.getTime() < b.end.getTime() && b.start.getTime() < a.end.getTime();
}

/** True when the busy window currently blocks its vehicle. */
export function isBlocking(w: BusyWindow, now: Date): boolean {
  if (w.kind !== "booking") return true;
  if (!w.status || !BLOCKING_STATUSES.has(w.status)) return false;
  if (HOLD_STATUSES.has(w.status) && w.holdExpiresAt && w.holdExpiresAt.getTime() <= now.getTime()) {
    return false; // expired hold is free even before the cron cancels it
  }
  return true;
}

function matchesCriteria(v: AvailabilityVehicle, req: SearchRequest): boolean {
  if (req.categoryId !== undefined && v.categoryId !== req.categoryId) return false;
  if (req.minPassengers !== undefined && (v.passengers ?? 0) < req.minPassengers) return false;
  if (req.minLuggage !== undefined && (v.luggageCapacity ?? 0) < req.minLuggage) return false;
  if (req.fuelType !== undefined && v.fuelType !== req.fuelType) return false;
  if (req.airConditioning !== undefined && req.airConditioning && !v.airConditioning) return false;
  if (req.requireSelfDrive && !v.selfDriveAvailable) return false;
  if (req.requireChauffeur && !v.chauffeurAvailable) return false;
  return true;
}

/**
 * Vehicles that can serve the request: not inactive/in maintenance, matching
 * every supplied criterion, and whose buffered occupied window overlaps no
 * blocking busy window of that vehicle (Requirements 7.1, 7.2, 7.4, 7.5).
 */
export function filterAvailable<V extends AvailabilityVehicle>(
  vehicles: V[],
  windows: BusyWindow[],
  req: SearchRequest,
  now: Date,
): V[] {
  const fallback = req.defaultBufferMinutes ?? DEFAULT_BUFFER_MINUTES;
  const live = windows.filter((w) => isBlocking(w, now));
  return vehicles.filter((v) => {
    if (v.status === "inactive" || v.status === "maintenance") return false;
    if (!matchesCriteria(v, req)) return false;
    const occupied = occupiedWindow(req, v.bufferMinutes ?? fallback);
    return !live.some((w) => w.vehicleId === v.id && overlaps(occupied, w));
  });
}

/**
 * Public calendar intervals: blocking windows reduced to start, end and kind
 * only, so no customer ID, booking ID or reference leaks (Requirement 7.7).
 */
export function toCalendarIntervals(busy: BusyWindow[], now: Date = new Date()): PublicInterval[] {
  return busy
    .filter((w) => isBlocking(w, now))
    .map((w) => ({ start: new Date(w.start), end: new Date(w.end), kind: w.kind }));
}
