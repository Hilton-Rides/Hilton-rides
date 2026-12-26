/**
 * Hold_Manager selection logic (pure; no I/O). Requirements 9.3, 9.5.
 * Mirrors the predicate in expire_holds() (supabase/migrations/010c_expire_holds.sql).
 */
import type { BookingStatus } from "./types";

export const HOLD_EXPIRED_REASON = "hold_expired";

/** Statuses that carry a temporary hold. */
export const HOLD_STATUSES: readonly BookingStatus[] = ["pending", "awaiting_payment"];

export interface HoldCandidate {
  id: string;
  status: BookingStatus;
  /** ISO string, Date, or null when the booking has no hold. */
  hold_expires_at: string | Date | null;
}

/** True when the booking is a Pending/Awaiting_Payment hold whose expiry is at or before `now`. */
export function isExpiredHold(booking: HoldCandidate, now: Date): boolean {
  if (!HOLD_STATUSES.includes(booking.status)) return false;
  if (booking.hold_expires_at == null) return false;
  const expiry = new Date(booking.hold_expires_at).getTime();
  if (Number.isNaN(expiry)) return false;
  return expiry <= now.getTime();
}

/** Bookings that the Hold_Manager must cancel at `now`. */
export function selectExpiredHolds<T extends HoldCandidate>(bookings: readonly T[], now: Date): T[] {
  return bookings.filter((b) => isExpiredHold(b, now));
}
