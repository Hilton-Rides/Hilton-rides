/**
 * Pure refund rules (Requirements 19.2, 19.3, 19.6). No I/O, safe anywhere.
 * All amounts are integer kobo.
 */
import { refundPercentageFor, refundableKobo } from "@/lib/booking/cancellation-tier";

/** Refund owed on cancellation, using the existing cancellation policy tiers. */
export function calculateCancellationRefund(
  paidKobo: number,
  startDate: Date | string,
  now: Date = new Date(),
): { percentage: 0 | 50 | 100; amountKobo: number } {
  const percentage = refundPercentageFor(startDate, now);
  return { percentage, amountKobo: refundableKobo(paidKobo, percentage) };
}

export type OverRefundCheck =
  | { ok: true }
  | { ok: false; code: "INVALID_AMOUNT" | "OVER_REFUND"; refundableKobo: number };

/**
 * Over-refund guard: active refunds (pending, approved, processing, completed)
 * plus the requested amount must not exceed the succeeded payments.
 * `create_refund_tx` applies the same rule under a row lock; this mirrors it
 * for pre-checks and tests.
 */
export function checkOverRefund(input: {
  totalPaidKobo: number;
  activeRefundedKobo: number;
  requestedKobo: number;
}): OverRefundCheck {
  const { totalPaidKobo, activeRefundedKobo, requestedKobo } = input;
  const refundable = Math.max(totalPaidKobo - activeRefundedKobo, 0);
  if (!Number.isInteger(requestedKobo) || requestedKobo <= 0) {
    return { ok: false, code: "INVALID_AMOUNT", refundableKobo: refundable };
  }
  if (requestedKobo > refundable) {
    return { ok: false, code: "OVER_REFUND", refundableKobo: refundable };
  }
  return { ok: true };
}

/** 19.6: the booking becomes Refunded once completed refunds cover all succeeded payments. */
export function isFullyRefunded(totalPaidKobo: number, completedRefundKobo: number): boolean {
  return totalPaidKobo > 0 && completedRefundKobo >= totalPaidKobo;
}
