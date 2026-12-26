/**
 * processSuccessfulCharge: the single path that turns a provider charge into a
 * confirmed booking. Called by the webhook processor and the payment callback.
 * Requirements: 16.3, 16.4, 16.5, 16.6
 *
 * Server-only. Steps:
 *  1. Load the payment by its unique reference.
 *  2. Re-verify with the provider (never trust the webhook/callback payload).
 *  3. Compare verified amount (kobo) and currency to the payment row.
 *     Mismatch -> payment `amount_mismatch`, booking left unconfirmed.
 *  4. Call `confirm_booking_tx` (service role). It is idempotent, so webhook
 *     and callback racing on the same reference yield one confirmation.
 */
import "server-only";

import { createServiceRoleClient } from "@/lib/supabase/service";
import { PaymentService } from "@/lib/services/payment.service";
import type { PaymentProvider } from "@/types/database.types";

export type ChargeOutcome =
  | {
      status: "confirmed";
      bookingId: string;
      alreadyConfirmed: boolean;
      invoiceId: string | null;
    }
  | { status: "vehicle_unavailable"; bookingId: string; paymentId: string }
  | { status: "not_found" }
  | { status: "failed"; message?: string }
  | { status: "amount_mismatch"; expectedKobo: number; verifiedKobo: number }
  | { status: "ignored"; paymentStatus: string }
  | { status: "error"; message: string };

interface PaymentRow {
  id: string;
  booking_id: string;
  provider: string;
  reference: string;
  amount_kobo: number | string;
  currency: string;
  status: string;
}

interface ConfirmResult {
  booking_id: string;
  payment_id?: string;
  code?: string;
  confirmed: boolean;
  already_confirmed: boolean;
  invoice_id: string | null;
}

const PROVIDERS = ["paystack", "flutterwave"] as const;

export async function processSuccessfulCharge(
  reference: string,
): Promise<ChargeOutcome> {
  if (!reference || typeof reference !== "string") {
    return { status: "not_found" };
  }

  // payments / confirm_booking_tx are not in the generated Database types yet.
  const supabase = createServiceRoleClient() as any;

  const { data: payment, error: loadError } = await supabase
    .from("payments")
    .select("id, booking_id, provider, reference, amount_kobo, currency, status")
    .eq("reference", reference)
    .maybeSingle();

  if (loadError) return { status: "error", message: loadError.message };
  if (!payment) return { status: "not_found" };

  const row = payment as PaymentRow;

  // Already succeeded: skip provider call, re-run the idempotent confirmation
  // so a half-finished earlier attempt is completed.
  if (row.status !== "success") {
    // Terminal states that must not be flipped by a late event.
    if (["refunded", "partially_refunded", "abandoned"].includes(row.status)) {
      return { status: "ignored", paymentStatus: row.status };
    }
    // An earlier mismatch is held for finance review, not re-evaluated.
    if (row.status === "amount_mismatch") {
      return { status: "ignored", paymentStatus: row.status };
    }

    if (!(PROVIDERS as readonly string[]).includes(row.provider)) {
      return { status: "error", message: `Unknown provider: ${row.provider}` };
    }

    const verification = await PaymentService.verifyPayment(
      row.provider as PaymentProvider,
      row.reference,
    );

    if (!verification.success || verification.status !== "success") {
      // 16.6: provider reports failure. Do not downgrade a success.
      await supabase
        .from("payments")
        .update({
          status: "failed",
          provider_payload: { verification_message: verification.message ?? null },
        })
        .eq("id", row.id)
        .in("status", ["pending", "failed"]);
      return { status: "failed", message: verification.message };
    }

    const expectedKobo = Number(row.amount_kobo);
    const verifiedKobo = Math.round((verification.amount ?? NaN) * 100);
    const currencyOk =
      (verification.currency ?? "").toUpperCase() ===
      row.currency.toUpperCase();

    // 16.5: amount or currency differs (or is missing) -> flag, do not confirm.
    if (!Number.isFinite(verifiedKobo) || verifiedKobo !== expectedKobo || !currencyOk) {
      await supabase
        .from("payments")
        .update({
          status: "amount_mismatch",
          provider_payload: {
            verified_amount_kobo: Number.isFinite(verifiedKobo) ? verifiedKobo : null,
            verified_currency: verification.currency ?? null,
            expected_amount_kobo: expectedKobo,
            expected_currency: row.currency,
            transaction_id: verification.transactionId ?? null,
          },
        })
        .eq("id", row.id)
        .in("status", ["pending", "failed"]);
      return {
        status: "amount_mismatch",
        expectedKobo,
        verifiedKobo: Number.isFinite(verifiedKobo) ? verifiedKobo : -1,
      };
    }
  }

  // 16.4: confirm in one DB transaction; the RPC is idempotent per reference.
  const { data, error } = await supabase.rpc("confirm_booking_tx", {
    p_payment_reference: row.reference,
  });
  if (error) return { status: "error", message: error.message };

  const result = (Array.isArray(data) ? data[0] : data) as ConfirmResult | null;
  if (!result || !result.booking_id) {
    return { status: "error", message: "confirm_booking_tx returned no result" };
  }
  // 9.7: window taken while the booking was hold_expired; payment stays succeeded.
  if (result.code === "VEHICLE_UNAVAILABLE") {
    return {
      status: "vehicle_unavailable",
      bookingId: result.booking_id,
      paymentId: result.payment_id ?? row.id,
    };
  }
  if (!result.confirmed && !result.already_confirmed) {
    return { status: "error", message: "Booking could not be confirmed" };
  }

  return {
    status: "confirmed",
    bookingId: result.booking_id,
    alreadyConfirmed: Boolean(result.already_confirmed),
    invoiceId: result.invoice_id ?? null,
  };
}
