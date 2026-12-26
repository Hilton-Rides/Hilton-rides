/**
 * Refund_Service. Requirements: 19.1-19.7
 *
 * Server-only; writes use the service-role client. Flow:
 *  - createRefund: gated on `refunds.create` (19.1). Inserts a `pending`
 *    request through `create_refund_tx`, which enforces the over-refund guard
 *    under a booking row lock (19.3).
 *  - createCancellationRefundRequest: for a customer cancellation, sizes the
 *    request with the existing cancellation tiers (19.2). The caller has
 *    already authorised the cancellation itself.
 *  - approveRefund: gated on `refunds.create`. Atomically claims the refund
 *    (pending/approved -> processing), submits to the provider that took the
 *    payment and stores the provider reference (19.4). Also processes the
 *    `pending` hold-expired refunds raised by handle-callback.
 *  - markRefundProcessed / markRefundFailed: status updates (19.5, 19.7),
 *    reusable by the refund webhook handler (task 20.2).
 *  - 19.6: once completed refunds cover all succeeded payments the booking is
 *    moved to Refunded through transitionBooking.
 *
 * Refund statuses map to the spec as: completed = Processed, failed = Failed.
 */
import "server-only";

import { guardPermission } from "@/lib/auth/with-permission";
import { transitionBooking } from "@/lib/booking/transition";
import { issueCreditNoteForRefund } from "@/lib/invoices/invoice-service";
import { createServiceRoleClient } from "@/lib/supabase/service";
import { calculateCancellationRefund, isFullyRefunded } from "./refund-core";
import { submitProviderRefund } from "./refund-provider";

export type RefundResult<T = object> =
  | ({ success: true } & T)
  | { success: false; error: string; code?: string; refundableKobo?: number };

const PAID_STATUSES = ["success", "partially_refunded", "refunded"];

function db() {
  // refunds/payments RPCs are not in the generated Database types.
  return createServiceRoleClient() as any;
}

async function insertRefund(params: {
  bookingId: string;
  amountKobo: number;
  reason: string | null;
  paymentId?: string | null;
  requestedBy: string | null;
}): Promise<RefundResult<{ refundId: string; paymentId: string }>> {
  const { data, error } = await db().rpc("create_refund_tx", {
    p_booking_id: params.bookingId,
    p_payment_id: params.paymentId ?? null,
    p_amount_kobo: params.amountKobo,
    p_reason: params.reason,
    p_requested_by: params.requestedBy,
  });
  if (error || !data) {
    return { success: false, error: error?.message ?? "Refund request failed", code: "RPC_ERROR" };
  }
  if (!data.ok) {
    const messages: Record<string, string> = {
      OVER_REFUND: "Refund would exceed the amount paid for this booking",
      INVALID_AMOUNT: "Refund amount must be a positive whole number of kobo",
      NO_SUCCEEDED_PAYMENT: "Booking has no succeeded payment to refund",
      BOOKING_NOT_FOUND: "Booking not found",
    };
    return {
      success: false,
      code: data.code,
      error: messages[data.code] ?? "Refund rejected",
      refundableKobo: data.refundable_kobo != null ? Number(data.refundable_kobo) : undefined,
    };
  }
  return { success: true, refundId: data.refund_id, paymentId: data.payment_id };
}

/** 19.1 / 19.3: staff-created refund request. */
export async function createRefund(input: {
  bookingId: string;
  amountKobo: number;
  reason?: string;
  paymentId?: string;
}): Promise<RefundResult<{ refundId: string; paymentId: string }>> {
  const guard = await guardPermission("refunds.create", "createRefund");
  if (!guard.ok) return { success: false, error: guard.error, code: "FORBIDDEN" };
  return insertRefund({
    bookingId: input.bookingId,
    amountKobo: input.amountKobo,
    reason: input.reason ?? null,
    paymentId: input.paymentId,
    requestedBy: guard.userId,
  });
}

/**
 * 19.2: refund request for a cancelled booking, sized by the cancellation
 * tiers on what was actually paid. Left `pending` for staff approval.
 * A 0% tier creates no request.
 */
export async function createCancellationRefundRequest(
  bookingId: string,
  requestedBy: string | null,
  now: Date = new Date(),
): Promise<
  RefundResult<{ refundId: string | null; percentage: number; amountKobo: number }>
> {
  const supabase = db();
  const { data: booking } = await supabase
    .from("bookings")
    .select("id, start_date")
    .eq("id", bookingId)
    .maybeSingle();
  if (!booking) return { success: false, error: "Booking not found", code: "BOOKING_NOT_FOUND" };

  const { data: payments } = await supabase
    .from("payments")
    .select("amount_kobo")
    .eq("booking_id", bookingId)
    .in("status", PAID_STATUSES);
  const paid = ((payments ?? []) as { amount_kobo: number | string }[]).reduce(
    (sum, p) => sum + Number(p.amount_kobo),
    0,
  );

  const { percentage, amountKobo } = calculateCancellationRefund(paid, booking.start_date, now);
  if (amountKobo <= 0) return { success: true, refundId: null, percentage, amountKobo: 0 };

  const created = await insertRefund({
    bookingId,
    amountKobo,
    reason: `Customer cancellation (${percentage}% tier)`,
    requestedBy,
  });
  if (!created.success) return created;
  return { success: true, refundId: created.refundId, percentage, amountKobo };
}

/** 19.4 / 19.7: approve a pending refund and submit it to the original provider. */
export async function approveRefund(
  refundId: string,
): Promise<RefundResult<{ status: "processing" | "completed" | "failed"; providerRef?: string }>> {
  const guard = await guardPermission("refunds.create", "approveRefund");
  if (!guard.ok) return { success: false, error: guard.error, code: "FORBIDDEN" };
  return submitRefund(refundId, guard.userId);
}

/** Submission without the permission check, for trusted server paths only. */
export async function submitRefund(
  refundId: string,
  approvedBy: string | null,
): Promise<RefundResult<{ status: "processing" | "completed" | "failed"; providerRef?: string }>> {
  const supabase = db();

  // Atomic claim: only one caller can move pending/approved -> processing.
  const { data: claimed, error: claimError } = await supabase
    .from("refunds")
    .update({ status: "processing", approved_by: approvedBy })
    .eq("id", refundId)
    .in("status", ["pending", "approved"])
    .select("id, booking_id, payment_id, amount_kobo")
    .maybeSingle();
  if (claimError) return { success: false, error: claimError.message };
  if (!claimed) {
    return { success: false, error: "Refund is not awaiting approval", code: "INVALID_STATE" };
  }

  const { data: payment } = await supabase
    .from("payments")
    .select("provider, reference, provider_payload")
    .eq("id", claimed.payment_id)
    .maybeSingle();
  if (!payment) {
    await supabase.from("refunds").update({ status: "approved" }).eq("id", refundId);
    return { success: false, error: "Original payment not found" };
  }

  const result = await submitProviderRefund({
    provider: payment.provider,
    paymentReference: payment.reference,
    providerTransactionId: payment.provider_payload?.transaction_id ?? null,
    amountKobo: Number(claimed.amount_kobo),
    note: `Refund ${refundId}`,
  });

  if (!result.ok) {
    if (result.rejected) {
      await markRefundFailed(refundId, result.reason);
      return { success: true, status: "failed" };
    }
    // Outcome unknown or nothing sent: return to approved so it can be retried.
    await supabase.from("refunds").update({ status: "approved" }).eq("id", refundId);
    return { success: false, error: result.reason, code: "PROVIDER_UNAVAILABLE" };
  }

  const { error: refError } = await supabase
    .from("refunds")
    .update({ provider_refund_ref: result.providerRef })
    .eq("id", refundId);
  if (refError) {
    // The provider accepted the refund; keep it `processing` and surface the problem.
    console.error("Failed to store provider refund reference:", refError);
    return { success: false, error: refError.message };
  }

  if (result.processed) {
    await markRefundProcessed(refundId);
    return { success: true, status: "completed", providerRef: result.providerRef };
  }
  return { success: true, status: "processing", providerRef: result.providerRef };
}

/**
 * 19.5 / 19.6: mark a refund Processed, update the payment, and move the
 * booking to Refunded when completed refunds equal the succeeded payments.
 * Idempotent.
 */
export async function markRefundProcessed(
  refundId: string,
): Promise<RefundResult<{ bookingRefunded: boolean }>> {
  const supabase = db();
  const { data: refund, error } = await supabase
    .from("refunds")
    .update({ status: "completed", processed_at: new Date().toISOString(), failure_reason: null })
    .eq("id", refundId)
    .in("status", ["pending", "approved", "processing", "completed"])
    .select("id, booking_id, payment_id")
    .maybeSingle();
  if (error) return { success: false, error: error.message };
  if (!refund) return { success: false, error: "Refund not found or not refundable", code: "INVALID_STATE" };

  // 20.7: credit note referencing the original invoice. Idempotent per refund;
  // a failure is logged and does not undo the processed refund.
  try {
    const note = await issueCreditNoteForRefund(refundId);
    if (!note.success && note.code !== "NO_ORIGINAL_INVOICE") {
      console.error("Credit note issue failed:", refundId, note.error);
    }
  } catch (err) {
    console.error("Credit note issue failed:", refundId, err);
  }
  // Payment status: refunded when its completed refunds cover it.
  const { data: payment } = await supabase
    .from("payments")
    .select("amount_kobo")
    .eq("id", refund.payment_id)
    .maybeSingle();
  const { data: payRefunds } = await supabase
    .from("refunds")
    .select("amount_kobo")
    .eq("payment_id", refund.payment_id)
    .eq("status", "completed");
  const payRefunded = sumKobo(payRefunds);
  if (payment) {
    await supabase
      .from("payments")
      .update({
        status: payRefunded >= Number(payment.amount_kobo) ? "refunded" : "partially_refunded",
      })
      .eq("id", refund.payment_id);
  }

  const { data: allPayments } = await supabase
    .from("payments")
    .select("amount_kobo")
    .eq("booking_id", refund.booking_id)
    .in("status", PAID_STATUSES);
  const { data: allRefunds } = await supabase
    .from("refunds")
    .select("amount_kobo")
    .eq("booking_id", refund.booking_id)
    .eq("status", "completed");

  let bookingRefunded = false;
  if (isFullyRefunded(sumKobo(allPayments), sumKobo(allRefunds))) {
    const moved = await transitionBooking({
      bookingId: refund.booking_id,
      toStatus: "refunded",
      actor: "system",
      reason: "All payments refunded",
    });
    bookingRefunded = moved.ok;
    if (!moved.ok && moved.code !== "INVALID_TRANSITION") {
      return { success: false, error: moved.message ?? moved.code, code: moved.code };
    }
    if (!moved.ok) {
      // e.g. booking still Confirmed: staff must cancel it first.
      await supabase
        .from("bookings")
        .update({
          needs_staff_follow_up: true,
          follow_up_reason: "Fully refunded but booking status does not allow Refunded; review.",
        })
        .eq("id", refund.booking_id);
    }
  }
  return { success: true, bookingRefunded };
}

/** 19.7: provider rejected the refund; record the reason and notify finance staff. */
export async function markRefundFailed(
  refundId: string,
  reason: string,
): Promise<RefundResult> {
  const supabase = db();
  const { data: refund, error } = await supabase
    .from("refunds")
    .update({ status: "failed", failure_reason: reason })
    .eq("id", refundId)
    .in("status", ["pending", "approved", "processing", "failed"])
    .select("id, booking_id, amount_kobo")
    .maybeSingle();
  if (error) return { success: false, error: error.message };
  if (!refund) return { success: false, error: "Refund not found or already processed", code: "INVALID_STATE" };

  await notifyRefundFailure(refund.id, refund.booking_id, Number(refund.amount_kobo), reason);
  return { success: true };
}

function sumKobo(rows: { amount_kobo: number | string }[] | null | undefined): number {
  return (rows ?? []).reduce((s, r) => s + Number(r.amount_kobo), 0);
}

/** Best-effort email to every user holding `refunds.create`. Never throws. */
async function notifyRefundFailure(
  refundId: string,
  bookingId: string,
  amountKobo: number,
  reason: string,
): Promise<void> {
  try {
    const supabase = db();
    const { data: perm } = await supabase
      .from("permissions")
      .select("id")
      .eq("name", "refunds.create")
      .maybeSingle();
    if (!perm) return;
    const { data: roleRows } = await supabase
      .from("role_permissions")
      .select("role_id")
      .eq("permission_id", perm.id);
    const roleIds = ((roleRows ?? []) as { role_id: string }[]).map((r) => r.role_id);
    if (roleIds.length === 0) return;
    const { data: userRows } = await supabase
      .from("user_roles")
      .select("user_id")
      .in("role_id", roleIds);
    const userIds = [...new Set(((userRows ?? []) as { user_id: string }[]).map((u) => u.user_id))];

    const { sendEmail } = await import("@/lib/services/email.service");
    const amount = (amountKobo / 100).toLocaleString("en-NG", { minimumFractionDigits: 2 });
    for (const userId of userIds) {
      const { data: userData } = await supabase.auth.admin.getUserById(userId);
      const to = userData?.user?.email;
      if (!to) continue;
      const text = `Refund ${refundId} (NGN ${amount}) for booking ${bookingId} was rejected by the payment provider: ${reason}`;
      await sendEmail({ to, subject: "Refund failed", html: `<p>${text}</p>`, text }, userId);
    }
  } catch (error) {
    console.error("Refund failure notification failed:", error);
  }
}
