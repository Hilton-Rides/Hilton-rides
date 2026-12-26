/**
 * Paystack Webhook Handler
 * Requirements: 17.1, 17.2, 17.3, 17.4, 17.5, 17.6, 17.8, 17.9
 */

import { NextRequest } from "next/server";
import { parsePaystackRefundEvent } from "@/lib/payments/refund-webhook-core";
import { handlePaymentWebhook } from "@/lib/payments/webhook-processor";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  return handlePaymentWebhook(request, {
    provider: "paystack",
    signatureHeader: "x-paystack-signature",
    okBody: { received: true },
    parse: (payload) => {
      const eventType = typeof payload?.event === "string" ? payload.event : "";
      const reference =
        typeof payload?.data?.reference === "string"
          ? payload.data.reference
          : null;
      // Paystack sends no event id; the key falls back to type + reference.
      const refund = parsePaystackRefundEvent(payload);
      // Refund events carry no `reference`; key them by refund id so distinct
      // refunds never collapse into one event.
      const refundKey = refund?.refundRefs[0] ?? refund?.paymentRef ?? null;
      return {
        eventId: refund && refundKey ? `${eventType}:${refundKey}` : null,
        eventType,
        reference: reference ?? refund?.paymentRef ?? null,
        isChargeSuccess: eventType === "charge.success",
        refund,
      };
    },
  });
}
