/**
 * Server-only wrapper around the `transition_booking_tx` RPC (migration 010b).
 * Runs with the service-role client; never import from client code.
 * Requirements: 10.2-10.5, 16.1, 16.2
 */
import "server-only";
import { createServiceRoleClient } from "@/lib/supabase/service";
import type { BookingStatus, TransitionActor } from "./types";

export type TransitionResult =
  | { ok: true; bookingId: string; fromStatus: BookingStatus; toStatus: BookingStatus }
  | {
      ok: false;
      code: "BOOKING_NOT_FOUND" | "INVALID_TRANSITION" | "VEHICLE_UNAVAILABLE" | "RPC_ERROR";
      fromStatus?: BookingStatus;
      message?: string;
    };

export interface TransitionInput {
  bookingId: string;
  toStatus: BookingStatus;
  actor: TransitionActor;
  /** Profile id recorded in history; omit for system actors. */
  actorId?: string | null;
  reason?: string | null;
}

export async function transitionBooking(input: TransitionInput): Promise<TransitionResult> {
  const supabase = createServiceRoleClient();
  const { data, error } = await (supabase as any).rpc("transition_booking_tx", {
    p_booking_id: input.bookingId,
    p_to_status: input.toStatus,
    p_actor: input.actor,
    p_actor_id: input.actorId ?? null,
    p_reason: input.reason ?? null,
  });

  if (error || !data) {
    console.error("transition_booking_tx failed:", error);
    return { ok: false, code: "RPC_ERROR", message: error?.message };
  }
  if (data.ok) {
    return {
      ok: true,
      bookingId: data.booking_id,
      fromStatus: data.from_status,
      toStatus: data.to_status,
    };
  }
  return { ok: false, code: data.code, fromStatus: data.from_status };
}

/**
 * Confirm a booking after the caller has verified payment with the provider.
 * Server-only (not a server action). A Pending booking passes through
 * Awaiting_Payment first, since Pending -> Confirmed is not permitted (10.2).
 * Idempotent: an already-confirmed booking returns ok.
 *
 * Interim: confirm_booking_tx (task 18.1) will replace this and own loyalty,
 * invoice and payment writes in one transaction.
 */
export async function confirmVerifiedBooking(
  bookingId: string,
  reason = "Payment verified",
): Promise<TransitionResult> {
  const supabase = createServiceRoleClient();
  const { data: row } = await (supabase as any)
    .from("bookings")
    .select("status, customer_id, total_amount, loyalty_discount")
    .eq("id", bookingId)
    .maybeSingle();
  if (!row) return { ok: false, code: "BOOKING_NOT_FOUND" };
  if (row.status === "confirmed") {
    return { ok: true, bookingId, fromStatus: "confirmed", toStatus: "confirmed" };
  }
  if (row.status === "pending") {
    const step = await transitionBooking({
      bookingId,
      toStatus: "awaiting_payment",
      actor: "system",
      reason,
    });
    if (!step.ok) return step;
  }
  const result = await transitionBooking({ bookingId, toStatus: "confirmed", actor: "system", reason });

  // Interim best-effort loyalty handling carried over from the removed
  // confirmBooking action; task 18.1 moves this into confirm_booking_tx.
  if (result.ok && row.customer_id) {
    try {
      const { awardPoints, redeemPoints } = await import("@/lib/services/loyalty.service");
      await awardPoints(row.customer_id, row.total_amount, bookingId);
      if (row.loyalty_discount > 0) {
        await redeemPoints(row.customer_id, Math.floor(row.loyalty_discount), bookingId);
      }
    } catch (error) {
      console.error("Loyalty update after confirmation failed:", error);
    }
  }
  return result;
}
