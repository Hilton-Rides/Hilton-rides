/**
 * Pure reconciliation rules (no I/O). Requirements 18.1, 18.4, 18.6.
 *
 * The payments table's unfinished status is `pending` (the spec's "Initiated").
 */

export const RECONCILE_MIN_AGE_MS = 10 * 60_000;
export const RECONCILE_MAX_AGE_MS = 48 * 60 * 60_000;

export type ReconcileAction = "skip" | "verify" | "verify_then_abandon";

/**
 * - younger than 10 min: skip (the callback/webhook is likely still in flight)
 * - 10 min up to 48 h: verify with the provider
 * - 48 h or older: verify one last time; if still not successful, abandon
 */
export function classifyPendingPayment(
  createdAt: string | Date,
  now: Date,
): ReconcileAction {
  const created = new Date(createdAt).getTime();
  if (Number.isNaN(created)) return "skip";
  const age = now.getTime() - created;
  if (age < RECONCILE_MIN_AGE_MS) return "skip";
  if (age < RECONCILE_MAX_AGE_MS) return "verify";
  return "verify_then_abandon";
}

/** Statuses that need finance attention and are listed before everything else. */
export const ATTENTION_STATUSES: readonly string[] = ["amount_mismatch"];

export interface PaymentSortable {
  status: string;
  created_at: string;
  flagged?: boolean | null;
}

/** Mismatched/flagged first, then newest first. Does not mutate the input. */
export function sortPaymentsForStaff<T extends PaymentSortable>(rows: readonly T[]): T[] {
  const rank = (p: T) =>
    ATTENTION_STATUSES.includes(p.status) ? 0 : p.flagged ? 1 : 2;
  return [...rows].sort((a, b) => {
    const r = rank(a) - rank(b);
    if (r !== 0) return r;
    return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
  });
}
