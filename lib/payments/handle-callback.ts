/**
 * Verified payment handling for the customer return from the provider, plus the
 * hold-expired reinstatement/refund rule.
 * Requirements: 9.6, 9.7, 16.1, 16.3
 *
 * Server-only. Confirmation only ever happens through `processSuccessfulCharge`
 * (provider re-verification + `confirm_booking_tx`). The query string supplied
 * by the provider redirect is used only to find the reference, never trusted.
 *
 *  - 9.6: `confirm_booking_tx` reinstates a `hold_expired` cancelled booking as
 *    Confirmed when the vehicle window is still free.
 *  - 9.7: when it reports VEHICLE_UNAVAILABLE the payment stays succeeded, so
 *    we raise one full refund request and flag the booking for staff follow-up.
 */
import "server-only";
import { createServiceRoleClient } from "@/lib/supabase/service";
import { processSuccessfulCharge, type ChargeOutcome } from "./process-charge";

export const HOLD_EXPIRED_REFUND_REASON = "hold_expired_vehicle_unavailable";

export type CallbackOutcome =
  | { kind: "confirmed"; bookingId: string; invoiceId: string | null }
  | { kind: "refund_requested"; bookingId: string; refundId: string | null }
  | { kind: "retry"; bookingId: string | null; message?: string }
  | { kind: "under_review"; bookingId: string | null }
  | { kind: "not_found" }
  | { kind: "error"; message: string };

/** Picks the transaction reference from Paystack/Flutterwave redirect params. */
export function extractCallbackReference(
  params: URLSearchParams | Record<string, string | string[] | undefined>,
): string | null {
  const get = (key: string): string | null => {
    const value = params instanceof URLSearchParams ? params.get(key) : params[key];
    const v = Array.isArray(value) ? value[0] : value;
    return v && v.trim() ? v.trim() : null;
  };
  return get("reference") ?? get("trxref") ?? get("tx_ref");
}

/**
 * Raise a full refund request for the succeeded payment and flag the booking.
 * Idempotent: the unique index on refunds(payment_id) for this reason makes a
 * repeated call (callback + webhook race, or a refresh) a no-op.
 */
export async function requestHoldExpiredRefund(
  bookingId: string,
  paymentId: string,
): Promise<{ refundId: string | null; error?: string }> {
  const supabase = createServiceRoleClient() as any;

  const { data: payment, error: payError } = await supabase
    .from("payments")
    .select("id, amount_kobo")
    .eq("id", paymentId)
    .maybeSingle();
  if (payError || !payment) {
    return { refundId: null, error: payError?.message ?? "Payment not found" };
  }

  let refundId: string | null = null;
  const { data: inserted, error: insertError } = await supabase
    .from("refunds")
    .insert({
      booking_id: bookingId,
      payment_id: paymentId,
      amount_kobo: Number(payment.amount_kobo),
      reason: HOLD_EXPIRED_REFUND_REASON,
      status: "pending",
    })
    .select("id")
    .single();

  if (inserted) {
    refundId = inserted.id;
  } else if (insertError?.code === "23505") {
    // Already requested by a concurrent/earlier call.
    const { data: existing } = await supabase
      .from("refunds")
      .select("id")
      .eq("payment_id", paymentId)
      .eq("reason", HOLD_EXPIRED_REFUND_REASON)
      .maybeSingle();
    refundId = existing?.id ?? null;
  } else {
    return { refundId: null, error: insertError?.message ?? "Refund insert failed" };
  }

  const { error: flagError } = await supabase
    .from("bookings")
    .update({
      needs_staff_follow_up: true,
      follow_up_reason:
        "Payment received after hold expired and the vehicle is no longer available; full refund requested.",
    })
    .eq("id", bookingId);
  if (flagError) return { refundId, error: flagError.message };

  return { refundId };
}

/** Maps a charge outcome to a customer-facing outcome, raising the refund when needed. */
export async function resolveChargeOutcome(
  outcome: ChargeOutcome,
): Promise<CallbackOutcome> {
  switch (outcome.status) {
    case "confirmed":
      return { kind: "confirmed", bookingId: outcome.bookingId, invoiceId: outcome.invoiceId };
    case "vehicle_unavailable": {
      const { refundId, error } = await requestHoldExpiredRefund(
        outcome.bookingId,
        outcome.paymentId,
      );
      if (error) return { kind: "error", message: error };
      return { kind: "refund_requested", bookingId: outcome.bookingId, refundId };
    }
    case "failed":
      return { kind: "retry", bookingId: null, message: outcome.message };
    case "amount_mismatch":
    case "ignored":
      return { kind: "under_review", bookingId: null };
    case "not_found":
      return { kind: "not_found" };
    default:
      return { kind: "error", message: outcome.message };
  }
}

/** Entry point for the payment return: verify with the provider, then confirm/reinstate/refund. */
export async function handlePaymentCallback(
  reference: string | null,
): Promise<CallbackOutcome> {
  if (!reference) return { kind: "not_found" };
  const outcome = await processSuccessfulCharge(reference);
  const resolved = await resolveChargeOutcome(outcome);
  if (
    (resolved.kind === "retry" || resolved.kind === "under_review") &&
    !resolved.bookingId
  ) {
    const bookingId = await findBookingIdByReference(reference);
    if (bookingId) return { ...resolved, bookingId };
  }
  return resolved;
}

/** Server-side lookup of the booking behind a payment reference (service role). */
async function findBookingIdByReference(reference: string): Promise<string | null> {
  const supabase = createServiceRoleClient() as any;
  const { data } = await supabase
    .from("payments")
    .select("booking_id")
    .eq("reference", reference)
    .maybeSingle();
  return data?.booking_id ?? null;
}
