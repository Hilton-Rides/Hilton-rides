/**
 * Shared webhook processor for payment providers.
 * Requirements: 17.1, 17.2, 17.3, 17.4, 17.5, 17.6, 17.8, 17.9
 *
 * Server-only. Flow:
 *  1. Verify the provider signature over the RAW body (401 if missing/invalid,
 *     no data change).
 *  2. Parse the body.
 *  3. Record the event in `webhook_events` under a unique key. A duplicate key
 *     that is already processed returns 200 with no further change; a
 *     duplicate that is still unprocessed (earlier attempt failed) is retried.
 *  4. For charge-success events, call `processSuccessfulCharge`, which
 *     re-verifies with the provider (17.6).
 *  5. Mark the event processed. Any failure after step 1 returns 500 with a
 *     generic body and leaves the event unprocessed (17.8, 17.9).
 */
import "server-only";

import { NextResponse } from "next/server";
import { createServiceRoleClient } from "@/lib/supabase/service";
import { PaymentService } from "@/lib/services/payment.service";
import { processSuccessfulCharge } from "@/lib/payments/process-charge";
import { resolveChargeOutcome } from "@/lib/payments/handle-callback";
import { markRefundFailed, markRefundProcessed } from "@/lib/payments/refund-service";
import type { RefundWebhookInfo } from "@/lib/payments/refund-webhook-core";

export type WebhookProvider = "paystack" | "flutterwave";

export interface ParsedWebhookEvent {
  /** Provider event identifier, when the provider supplies one. */
  eventId?: string | null;
  eventType: string;
  /** Transaction reference (Paystack `reference`, Flutterwave `tx_ref`). */
  reference?: string | null;
  /** True when this event reports a successful charge to be processed. */
  isChargeSuccess: boolean;
  /** Present when this event reports a refund outcome (19.8). */
  refund?: RefundWebhookInfo | null;
}

export interface WebhookProviderConfig {
  provider: WebhookProvider;
  signatureHeader: string;
  parse(payload: any): ParsedWebhookEvent | null;
  okBody: Record<string, unknown>;
}

const GENERIC_ERROR = { error: "Internal server error" };

/** 17.4: provider + event id, else provider + event type + reference. */
export function buildEventKey(
  provider: string,
  event: Pick<ParsedWebhookEvent, "eventId" | "eventType" | "reference">,
): string {
  if (event.eventId) return `${provider}:${event.eventId}`;
  return `${provider}:${event.eventType}:${event.reference ?? ""}`;
}

export async function handlePaymentWebhook(
  request: Request,
  config: WebhookProviderConfig,
): Promise<NextResponse> {
  const ok = () => NextResponse.json(config.okBody, { status: 200 });

  // 17.1: raw body, untouched, before any parsing.
  const rawBody = await request.text();
  const signature = request.headers.get(config.signatureHeader);

  if (!signature) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  let signatureValid = false;
  try {
    signatureValid = PaymentService.verifyWebhookSignature(
      config.provider,
      rawBody,
      signature,
    );
  } catch (error) {
    // Provider not configured: nothing was verified, so nothing may change.
    console.error(`[webhook:${config.provider}] signature check failed`, error);
    return NextResponse.json(GENERIC_ERROR, { status: 500 });
  }
  if (!signatureValid) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  // Signature is valid from here on.
  let event: ParsedWebhookEvent | null;
  let payload: unknown;
  try {
    payload = JSON.parse(rawBody);
    event = config.parse(payload);
  } catch {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }
  if (!event || !event.eventType) {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }

  try {
    const supabase = createServiceRoleClient() as any;
    const eventKey = buildEventKey(config.provider, event);

    const { error: insertError } = await supabase.from("webhook_events").insert({
      provider: config.provider,
      event_key: eventKey,
      event_type: event.eventType,
      reference: event.reference ?? null,
      processed: false,
      payload,
    });

    if (insertError) {
      if (insertError.code !== "23505") throw insertError;

      // 17.5: already seen. Skip if processed; retry if a prior attempt failed.
      const { data: existing, error: loadError } = await supabase
        .from("webhook_events")
        .select("processed")
        .eq("event_key", eventKey)
        .maybeSingle();
      if (loadError) throw loadError;
      if (existing?.processed) return ok();
    }

    if (event.isChargeSuccess) {
      if (!event.reference) {
        // Nothing to act on; acknowledge so the provider stops retrying.
        await markProcessed(supabase, eventKey);
        return ok();
      }
      const outcome = await processSuccessfulCharge(event.reference);
      if (outcome.status === "error") {
        console.error(
          `[webhook:${config.provider}] charge processing error`,
          outcome.message,
        );
        return NextResponse.json(GENERIC_ERROR, { status: 500 });
      }
      if (outcome.status === "vehicle_unavailable") {
        // Late webhook won the race against the callback: raise the (idempotent)
        // hold-expired refund and flag the booking for staff.
        const resolved = await resolveChargeOutcome(outcome);
        if (resolved.kind === "error") {
          console.error(
            `[webhook:${config.provider}] hold-expired refund failed`,
            resolved.message,
          );
          return NextResponse.json(GENERIC_ERROR, { status: 500 });
        }
      }
      // confirmed / failed / amount_mismatch / ignored / not_found are all
      // final outcomes recorded by processSuccessfulCharge; retrying changes
      // nothing, so the event is complete.
    }

    if (event.refund) {
      const done = await processRefundEvent(supabase, config.provider, event.refund);
      if (!done) return NextResponse.json(GENERIC_ERROR, { status: 500 });
    }

    await markProcessed(supabase, eventKey);
    return ok();
  } catch (error) {
    console.error(`[webhook:${config.provider}] processing failed`, error);
    return NextResponse.json(GENERIC_ERROR, { status: 500 });
  }
}

/**
 * 19.8: apply a refund outcome. Returns true when the event is final (applied,
 * already applied, or unmatched/ambiguous and logged) and false on a transient
 * error, so the caller answers 500 and the event stays unprocessed for retry.
 * Throws on DB lookup errors (also 500).
 */
async function processRefundEvent(
  supabase: any,
  provider: WebhookProvider,
  info: RefundWebhookInfo,
): Promise<boolean> {
  if (info.outcome === "pending") return true;

  let refund: { id: string } | null = null;

  if (info.refundRefs.length > 0) {
    const { data, error } = await supabase
      .from("refunds")
      .select("id, payments!inner(provider)")
      .in("provider_refund_ref", info.refundRefs)
      .eq("payments.provider", provider);
    if (error) throw error;
    if (data?.length === 1) refund = data[0];
  }

  if (!refund && info.paymentRef) {
    const { data: payment, error: payError } = await supabase
      .from("payments")
      .select("id")
      .eq("provider", provider)
      .eq("reference", info.paymentRef)
      .maybeSingle();
    if (payError) throw payError;
    if (payment) {
      const { data: candidates, error } = await supabase
        .from("refunds")
        .select("id, amount_kobo")
        .eq("payment_id", payment.id)
        .in("status", ["processing", "approved"]);
      if (error) throw error;
      let matches: { id: string; amount_kobo: number | string }[] = candidates ?? [];
      if (matches.length > 1 && info.amountKobo != null) {
        matches = matches.filter((r) => Number(r.amount_kobo) === info.amountKobo);
      }
      if (matches.length === 1) refund = matches[0];
    }
  }

  if (!refund) {
    // Unknown or ambiguous: acknowledge so the provider does not retry forever.
    console.warn(
      `[webhook:${provider}] refund event unmatched`,
      info.refundRefs.join(",") || info.paymentRef,
    );
    return true;
  }

  const result =
    info.outcome === "processed"
      ? await markRefundProcessed(refund.id)
      : await markRefundFailed(refund.id, info.reason);
  if (result.success) return true;
  if (result.code === "INVALID_STATE") {
    // Refund already in a conflicting final state; retrying cannot change it.
    console.warn(`[webhook:${provider}] refund ${refund.id} ignored: ${result.error}`);
    return true;
  }
  console.error(`[webhook:${provider}] refund update failed`, result.error);
  return false;
}

async function markProcessed(supabase: any, eventKey: string): Promise<void> {
  const { error } = await supabase
    .from("webhook_events")
    .update({ processed: true })
    .eq("event_key", eventKey);
  if (error) throw error;
}
