import type { BookingStatus, TransitionActor } from "./types";

/** Permitted status transitions (Requirement 10.2). */
export const ALLOWED_TRANSITIONS: Record<BookingStatus, BookingStatus[]> = {
  pending: ["awaiting_payment", "cancelled"],
  awaiting_payment: ["confirmed", "pending", "cancelled"],
  confirmed: ["assigned", "active", "cancelled", "no_show"],
  assigned: ["active", "in_progress", "cancelled", "no_show"],
  active: ["in_progress", "completed"],
  in_progress: ["completed"],
  completed: ["refunded"],
  cancelled: ["refunded", "confirmed"],
  refunded: [],
  no_show: [],
};

/**
 * Whether `from` -> `to` is permitted for `actor` (Requirements 10.2-10.4).
 * Cancelled -> Confirmed is limited to the system actor (webhook / payment service).
 */
export function canTransition(from: BookingStatus, to: BookingStatus, actor: TransitionActor): boolean {
  const allowed = ALLOWED_TRANSITIONS[from];
  if (!allowed || !allowed.includes(to)) return false;
  if (from === "cancelled" && to === "confirmed") return actor === "system";
  return true;
}
