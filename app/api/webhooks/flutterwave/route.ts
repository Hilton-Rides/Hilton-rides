/**
 * Flutterwave Webhook Handler
 * Requirements: 17.1, 17.2, 17.3, 17.4, 17.5, 17.6, 17.8, 17.9
 */

import { NextRequest } from "next/server";
import { parseFlutterwaveRefundEvent } from "@/lib/payments/refund-webhook-core";
import { handlePaymentWebhook } from "@/lib/payments/webhook-processor";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  return handlePaymentWebhook(request, {
    provider: "flutterwave",
    signatureHeader: "verif-hash",
    okBody: { status: "ok" },
    parse: (payload) => {
      const eventType = typeof payload?.event === "string" ? payload.event : "";
      const data = payload?.data ?? {};
      const reference = typeof data.tx_ref === "string" ? data.tx_ref : null;
      // data.id is the transaction id; include the status so a failed attempt
      // and a later successful one on the same transaction are distinct events.
      const eventId =
        data.id !== undefined && data.id !== null
          ? `${eventType}:${data.id}:${String(data.status ?? "")}`
          : null;
      return {
        eventId,
        eventType,
        reference,
        isChargeSuccess:
          eventType === "charge.completed" && data.status === "successful",
        refund: parseFlutterwaveRefundEvent(payload),
      };
    },
  });
}
