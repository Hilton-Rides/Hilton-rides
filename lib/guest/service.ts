/**
 * Guest reference + token operations (Requirement 21.4). Server-only.
 *
 * Guests have no database access. Every function here runs with the service
 * role and only after `authorizeGuest` has verified the reference and token;
 * each acts on the booking that check returned, never on a client-supplied id.
 */
import "server-only";

import { transitionBooking } from "@/lib/booking/transition";
import { loadInvoicePdf, loadReceiptPdf, type PdfResult } from "@/lib/invoices/invoice-service";
import { initializePaymentForBooking } from "@/lib/payments/initialize";
import { createCancellationRefundRequest } from "@/lib/payments/refund-service";
import { createServiceRoleClient } from "@/lib/supabase/service";
import { getClientIdentifier } from "@/lib/utils/rate-limit";
import type { PaymentProvider } from "@/types/database.types";
import {
  resolveGuestAccess,
  type GuestAccessResult,
  type GuestBookingRecord,
} from "./access-core";
import { guestLimiter } from "./limiter";

function db() {
  return createServiceRoleClient() as any;
}

/** Look up a guest-accessible booking (only bookings created with a token). */
async function findByReference(reference: string): Promise<GuestBookingRecord | null> {
  const { data } = await db()
    .from("bookings")
    .select("*, vehicle:vehicles(brand, model, year)")
    .eq("reference_number", reference)
    .not("guest_access_token_hash", "is", null)
    .maybeSingle();
  return (data as GuestBookingRecord | null) ?? null;
}

/** Verify reference + token for a request, applying the per-IP limiter. */
export async function authorizeGuest(
  request: Request,
  input: { reference: unknown; token: unknown },
): Promise<GuestAccessResult> {
  return resolveGuestAccess(
    { limiter: guestLimiter, findByReference },
    { ip: getClientIdentifier(request), ...input },
  );
}

/** What a guest may see about their booking. Never includes the token hash. */
export async function getGuestBookingView(booking: GuestBookingRecord) {
  const b = booking as any;
  const supabase = db();
  const [{ data: payments }, { data: invoices }] = await Promise.all([
    supabase
      .from("payments")
      .select("id, status, amount_kobo, created_at")
      .eq("booking_id", b.id)
      .order("created_at", { ascending: true }),
    supabase
      .from("invoices")
      .select("id, number, kind")
      .eq("booking_id", b.id)
      .order("created_at", { ascending: true }),
  ]);
  return {
    reference: b.reference_number as string,
    status: b.status as string,
    vehicle: b.vehicle ? `${b.vehicle.brand} ${b.vehicle.model}` : null,
    serviceType: b.service_type as string | null,
    pickupAt: b.pickup_at as string | null,
    returnAt: b.return_at as string | null,
    pickupLocation: b.pickup_location as string | null,
    dropoffLocation: b.dropoff_location as string | null,
    totalAmount: Number(b.total_amount),
    outstandingAmount: Number(b.outstanding_amount ?? 0),
    holdExpiresAt: b.hold_expires_at as string | null,
    payments: ((payments ?? []) as any[]).map((p) => ({
      id: p.id as string,
      status: p.status as string,
      amountKobo: Number(p.amount_kobo),
    })),
    invoices: ((invoices ?? []) as any[]).map((i) => ({
      id: i.id as string,
      number: i.number as string,
      kind: i.kind as string,
    })),
  };
}

/** Start a payment for the verified booking. The amount comes from the price snapshot. */
export async function payGuestBooking(booking: GuestBookingRecord, provider: PaymentProvider = "paystack") {
  const b = booking as any;
  const email = typeof b.guest_info?.email === "string" ? b.guest_info.email : "";
  return initializePaymentForBooking({
    booking: b,
    customerEmail: email,
    customerId: b.customer_id ?? null,
    provider,
  });
}

export type GuestCancelResult =
  | { success: true; refundPercentage: number; refundKobo: number }
  | { success: false; error: string };

/**
 * Cancel the verified booking under the cancellation policy (Requirement 21.4).
 * Uses the same transition RPC and refund tier logic as other cancellations;
 * the refund request is left pending for staff approval.
 */
export async function cancelGuestBooking(
  booking: GuestBookingRecord,
  reason: string | null,
): Promise<GuestCancelResult> {
  const b = booking as any;
  if (b.status === "cancelled") return { success: false, error: "Booking is already cancelled" };
  if (b.status === "completed") return { success: false, error: "Cannot cancel a completed booking" };

  const trimmed = (reason ?? "").trim().slice(0, 500);
  const moved = await transitionBooking({
    bookingId: b.id,
    toStatus: "cancelled",
    actor: "user",
    actorId: null,
    reason: trimmed || "Cancelled by guest",
  });
  if (!moved.ok) {
    return { success: false, error: "This booking can no longer be cancelled." };
  }

  const refund = await createCancellationRefundRequest(b.id, null);
  const refundKobo = refund.success ? refund.amountKobo : 0;
  const refundPercentage = refund.success ? refund.percentage : 0;

  const recipient = b.guest_info?.email;
  if (typeof recipient === "string" && recipient) {
    try {
      const { EmailService } = await import("@/lib/services/email.service");
      await EmailService.sendCancellationEmail(recipient, {
        referenceNumber: b.reference_number,
        customerName: b.guest_info?.full_name || "Guest",
        vehicleName: b.vehicle ? `${b.vehicle.brand} ${b.vehicle.model}` : "your vehicle",
        refundAmount: refundKobo / 100,
        cancellationReason: trimmed || "Cancelled by guest",
      });
    } catch (error) {
      console.error("Error sending guest cancellation email:", error);
    }
  }
  return { success: true, refundPercentage, refundKobo };
}

/** Invoice / receipt PDF for the verified booking (guest requester variant). */
export async function loadGuestDocument(
  booking: GuestBookingRecord,
  kind: "invoice" | "receipt",
  id: string,
): Promise<PdfResult> {
  const requester = { kind: "guest" as const, verifiedBookingId: booking.id };
  return kind === "invoice" ? loadInvoicePdf(id, requester) : loadReceiptPdf(id, requester);
}
