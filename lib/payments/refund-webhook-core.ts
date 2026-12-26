/**
 * Pure mapping of provider refund webhook payloads. Requirement: 19.8
 * No server-only imports so it can be unit tested directly.
 */
export type RefundWebhookOutcome = "processed" | "failed" | "pending";

export interface RefundWebhookInfo {
  outcome: RefundWebhookOutcome;
  /** Candidate values for refunds.provider_refund_ref, most specific first. */
  refundRefs: string[];
  /** Original payment reference, used as a fallback lookup. */
  paymentRef: string | null;
  amountKobo: number | null;
  reason: string;
}

function str(v: unknown): string | null {
  if (typeof v === "string" && v.trim()) return v.trim();
  if (typeof v === "number" && Number.isFinite(v)) return String(v);
  return null;
}

function uniq(values: (string | null)[]): string[] {
  return [...new Set(values.filter((v): v is string => !!v))];
}

/** Paystack: refund.processed / refund.failed / refund.pending (amount in kobo). */
export function parsePaystackRefundEvent(payload: any): RefundWebhookInfo | null {
  const event = typeof payload?.event === "string" ? payload.event : "";
  const outcome: RefundWebhookOutcome | null =
    event === "refund.processed"
      ? "processed"
      : event === "refund.failed"
        ? "failed"
        : event === "refund.pending"
          ? "pending"
          : null;
  if (!outcome) return null;
  const data = payload?.data ?? {};
  const amount = Number(data.amount);
  return {
    outcome,
    refundRefs: uniq([str(data.id), str(data.refund_reference)]),
    paymentRef: str(data.transaction_reference) ?? str(data.transaction?.reference),
    amountKobo: Number.isFinite(amount) && amount > 0 ? Math.round(amount) : null,
    reason: str(data.failure_reason) ?? str(data.customer_note) ?? "Refund failed at provider",
  };
}

/** Flutterwave: refund.* events carrying a completed/failed status (major units). */
export function parseFlutterwaveRefundEvent(payload: any): RefundWebhookInfo | null {
  const event = typeof payload?.event === "string" ? payload.event.toLowerCase() : "";
  if (!event.startsWith("refund")) return null;
  const data = payload?.data ?? {};
  const status = String(data.status ?? "").toLowerCase();
  let outcome: RefundWebhookOutcome;
  if (event.endsWith("failed") || status === "failed") outcome = "failed";
  else if (event.endsWith("completed") || status === "completed") outcome = "processed";
  else outcome = "pending";
  const amount = Number(data.amount_refunded ?? data.amount);
  return {
    outcome,
    refundRefs: uniq([str(data.id), str(data.refund_id)]),
    paymentRef: str(data.tx_ref) ?? str(data.transaction?.tx_ref),
    amountKobo: Number.isFinite(amount) && amount > 0 ? Math.round(amount * 100) : null,
    reason: str(data.failure_reason) ?? str(data.comments) ?? "Refund failed at provider",
  };
}
