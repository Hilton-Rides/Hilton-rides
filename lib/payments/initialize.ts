/**
 * Shared payment initialisation for an already-authorised caller.
 *
 * The caller (customer session action or guest reference+token route) has
 * proved access to `booking`; this module never accepts a client amount. The
 * amount due comes from the booking's immutable price snapshot.
 * Requirements: 9.2, 15.3-15.7, 15.10, 21.4
 */
import "server-only";

import { createServiceRoleClient } from "@/lib/supabase/service";
import { PaymentService } from "@/lib/services/payment.service";
import { HOLD_STATUSES, isExpiredHold } from "@/lib/booking/holds";
import { transitionBooking } from "@/lib/booking/transition";
import { loadSystemSettings } from "@/lib/settings/server";
import type { PaymentProvider } from "@/types/database.types";
import type { PaymentInitResponse } from "@/types/payment.types";

export type InitializeResult =
  | { success: true; data: PaymentInitResponse }
  | { success: false; error: string };

export async function initializePaymentForBooking(params: {
  /** Booking row (any columns; needs id, status, hold_expires_at, vehicle_id, reference_number). */
  booking: any;
  customerEmail: string;
  /** Profile id for a customer; null for a guest. */
  customerId: string | null;
  provider: PaymentProvider;
}): Promise<InitializeResult> {
  const { booking: b, customerEmail, customerId } = params;
  const bookingId = b.id as string;
  let paymentId: string | null = null;
  try {
    // 15.7: only Pending / Awaiting_Payment bookings with a live hold.
    if (!HOLD_STATUSES.includes(b.status)) {
      return {
        success: false,
        error: "This booking can no longer be paid for because it has already been processed or cancelled.",
      };
    }
    const now = new Date();
    if (isExpiredHold({ id: b.id, status: b.status, hold_expires_at: b.hold_expires_at }, now)) {
      return {
        success: false,
        error: "Your hold on this vehicle has expired. Please start a new booking.",
      };
    }

    // 15.4 / 15.5: reject providers that are not enabled.
    const settings = await loadSystemSettings();
    const selectedProvider: PaymentProvider = params.provider || "paystack";
    if (!(settings.enabledPaymentProviders as string[]).includes(selectedProvider)) {
      return { success: false, error: "The selected payment provider is not available." };
    }

    if (!customerEmail) return { success: false, error: "Customer email not found" };

    // 15.3: amount due comes from the price snapshot / payment plan.
    const service = createServiceRoleClient() as any;
    const { data: snapshot } = await service
      .from("booking_price_snapshots")
      .select("quote")
      .eq("booking_id", bookingId)
      .maybeSingle();

    const quote = snapshot?.quote as { totalKobo?: unknown; amountDueNowKobo?: unknown } | undefined;
    const amountKobo = Number(quote?.amountDueNowKobo);
    const totalKobo = Number(quote?.totalKobo);
    if (!quote || !Number.isSafeInteger(amountKobo) || amountKobo <= 0) {
      return { success: false, error: "Unable to determine the amount due for this booking." };
    }
    // 15.6: integer kobo only.
    const purpose = amountKobo < totalKobo ? "deposit" : "full";

    const paymentReference = PaymentService.generatePaymentReference(bookingId);

    // 15.1 / 15.2: one payment row per attempt; unique reference.
    const { data: inserted, error: insertError } = await service
      .from("payments")
      .insert({
        booking_id: bookingId,
        provider: selectedProvider,
        reference: paymentReference,
        amount_kobo: amountKobo,
        currency: "NGN",
        purpose,
        status: "pending",
      })
      .select("id")
      .single();

    if (insertError || !inserted) {
      console.error("Error creating payment record:", insertError);
      return { success: false, error: "Failed to start payment. Please try again." };
    }
    paymentId = inserted.id as string;

    // 15.10: earlier unfinished attempts for this booking become abandoned.
    const { error: abandonError } = await service
      .from("payments")
      .update({ status: "abandoned" })
      .eq("booking_id", bookingId)
      .eq("status", "pending")
      .neq("id", paymentId);
    if (abandonError) {
      console.error("Error abandoning prior payments:", abandonError);
    }

    // The provider interface takes naira; kobo/100 is converted back to the
    // same integer kobo (Math.round(amount * 100)) before it is sent.
    const paymentResponse = await PaymentService.initializePayment(
      selectedProvider,
      amountKobo / 100,
      customerEmail,
      paymentReference,
      {
        bookingId,
        paymentId,
        customerId,
        vehicleId: b.vehicle_id,
        referenceNumber: b.reference_number,
      },
    );

    if (!paymentResponse.success) {
      await service.from("payments").update({ status: "failed" }).eq("id", paymentId);
      return {
        success: false,
        error: paymentResponse.error || "Failed to initialize payment with provider",
      };
    }

    // The provider may return its own reference (if it differs from ours).
    if (paymentResponse.reference && paymentResponse.reference !== paymentReference) {
      await service
        .from("payments")
        .update({ provider_payload: { provider_reference: paymentResponse.reference } })
        .eq("id", paymentId);
    }

    // 9.2: Pending -> Awaiting_Payment and extend the hold by the payment window.
    if (b.status === "pending") {
      const step = await transitionBooking({
        bookingId,
        toStatus: "awaiting_payment",
        actor: "system",
        actorId: customerId,
        reason: "Payment initialised",
      });
      if (!step.ok && step.code !== "INVALID_TRANSITION") {
        console.error("Failed to set Awaiting_Payment:", step);
      }
    }
    const windowMs = settings.paymentWindowMinutes * 60_000;
    const currentExpiry = b.hold_expires_at ? new Date(b.hold_expires_at).getTime() : 0;
    // Never shorten an existing hold.
    const newExpiry = new Date(Math.max(currentExpiry, now.getTime()) + windowMs);
    const { error: holdError } = await service
      .from("bookings")
      .update({ hold_expires_at: newExpiry.toISOString() })
      .eq("id", bookingId)
      .in("status", [...HOLD_STATUSES]);
    if (holdError) {
      console.error("Error extending hold:", holdError);
    }

    return { success: true, data: paymentResponse };
  } catch (error) {
    console.error("Unexpected error in initializePaymentForBooking:", error);
    if (paymentId) {
      try {
        await (createServiceRoleClient() as any)
          .from("payments")
          .update({ status: "failed" })
          .eq("id", paymentId)
          .eq("status", "pending");
      } catch {
        // best effort
      }
    }
    return { success: false, error: "An unexpected error occurred while initializing payment" };
  }
}
