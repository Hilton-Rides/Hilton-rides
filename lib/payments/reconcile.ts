/**
 * Payment reconciliation job. Requirements 18.1, 18.3, 18.4.
 *
 * Server-only. For every `pending` payment aged 10 min to 48 h the provider is
 * asked for the transaction state. A successful charge goes through
 * `processSuccessfulCharge` (same confirmation logic as callback/webhook).
 * A not-yet-successful result leaves the payment pending, because the provider
 * adapters report outages and unpaid transactions as "failed" alike, so a
 * single negative answer is not proof. After 48 h a payment that still is not
 * successful is marked `abandoned`. This also clears rows left by a crash
 * between the insert and the provider call in initializePayment, which the
 * provider has never heard of.
 */
import "server-only";

import { createServiceRoleClient } from "@/lib/supabase/service";
import { PaymentService } from "@/lib/services/payment.service";
import type { PaymentProvider } from "@/types/database.types";
import { processSuccessfulCharge } from "./process-charge";
import { classifyPendingPayment, RECONCILE_MIN_AGE_MS } from "./reconcile-core";

const BATCH_SIZE = 200;

export interface ReconcileSummary {
  examined: number;
  confirmed: number;
  mismatched: number;
  abandoned: number;
  unresolved: number;
  errors: number;
}

interface PendingRow {
  id: string;
  provider: string;
  reference: string;
  created_at: string;
}

export async function reconcilePayments(now: Date = new Date()): Promise<ReconcileSummary> {
  const summary: ReconcileSummary = {
    examined: 0,
    confirmed: 0,
    mismatched: 0,
    abandoned: 0,
    unresolved: 0,
    errors: 0,
  };
  const supabase = createServiceRoleClient() as any;

  const cutoff = new Date(now.getTime() - RECONCILE_MIN_AGE_MS).toISOString();
  const { data, error } = await supabase
    .from("payments")
    .select("id, provider, reference, created_at")
    .eq("status", "pending")
    .lte("created_at", cutoff)
    .order("created_at", { ascending: true })
    .limit(BATCH_SIZE);
  if (error) throw new Error(error.message);

  for (const row of (data ?? []) as PendingRow[]) {
    const action = classifyPendingPayment(row.created_at, now);
    if (action === "skip") continue;
    summary.examined++;

    try {
      let paid = false;
      try {
        const verification = await PaymentService.verifyPayment(
          row.provider as PaymentProvider,
          row.reference,
        );
        paid = verification.success && verification.status === "success";
      } catch {
        // Unknown provider or adapter failure: treated as not paid.
      }

      if (paid) {
        const outcome = await processSuccessfulCharge(row.reference);
        if (outcome.status === "confirmed" || outcome.status === "vehicle_unavailable") {
          summary.confirmed++;
        } else if (outcome.status === "amount_mismatch") {
          summary.mismatched++;
        } else {
          summary.errors++;
        }
        continue;
      }

      if (action === "verify_then_abandon") {
        const { error: abandonError } = await supabase
          .from("payments")
          .update({ status: "abandoned" })
          .eq("id", row.id)
          .eq("status", "pending");
        if (abandonError) summary.errors++;
        else summary.abandoned++;
      } else {
        summary.unresolved++;
      }
    } catch (err) {
      console.error("[reconcile-payments] failed for", row.reference, err);
      summary.errors++;
    }
  }

  return summary;
}
