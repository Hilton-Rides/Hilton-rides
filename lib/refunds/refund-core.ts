/**
 * Pure refund rules (Requirements 19.3, 19.6). All amounts are integer kobo.
 */

/** Refunds that still count against the refundable balance. */
const COUNTED_STATUSES = new Set(["pending", "approved", "processing", "completed"]);

export interface RefundLike {
  amount_kobo: number | string;
  status: string;
}

export function sumSucceededKobo(payments: { amount_kobo: number | string; status: string }[]): number {
  return payments
    .filter((p) => p.status === "success" || p.status === "partially_refunded")
    .reduce((s, p) => s + Number(p.amount_kobo), 0);
}

/** Refunds that are pending, in flight or done. Failed/rejected ones free the balance. */
export function sumActiveRefundsKobo(refunds: RefundLike[]): number {
  return refunds
    .filter((r) => COUNTED_STATUSES.has(r.status))
    .reduce((s, r) => s + Number(r.amount_kobo), 0);
}

export function sumProcessedRefundsKobo(refunds: RefundLike[]): number {
  return refunds
    .filter((r) => r.status === "completed")
    .reduce((s, r) => s + Number(r.amount_kobo), 0);
}

/** 19.3: true when the request would push total refunds above total succeeded payments. */
export function wouldOverRefund(
  requestedKobo: number,
  succeededKobo: number,
  existingRefunds: RefundLike[],
): boolean {
  return sumActiveRefundsKobo(existingRefunds) + requestedKobo > succeededKobo;
}

/** 19.6: processed refunds equal the total succeeded payments. */
export function isFullyRefunded(succeededKobo: number, refunds: RefundLike[]): boolean {
  return succeededKobo > 0 && sumProcessedRefundsKobo(refunds) >= succeededKobo;
}

export function isValidRefundAmount(kobo: unknown): kobo is number {
  return typeof kobo === "number" && Number.isSafeInteger(kobo) && kobo > 0;
}
