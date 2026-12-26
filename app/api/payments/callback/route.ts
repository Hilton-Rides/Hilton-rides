/**
 * Payment return endpoint. The provider redirects the customer here with the
 * transaction reference; we re-verify with the provider server-side and only
 * then confirm (16.1, 16.3), reinstating or refunding hold-expired bookings
 * (9.6, 9.7). The customer is redirected to a result page.
 */
import { NextResponse, type NextRequest } from "next/server";
import {
  extractCallbackReference,
  handlePaymentCallback,
} from "@/lib/payments/handle-callback";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const reference = extractCallbackReference(request.nextUrl.searchParams);
  const outcome = await handlePaymentCallback(reference);

  // 18.5: failed payments land on the retry view (reference, hold expiry, retry).
  const retryPath =
    outcome.kind === "retry" && outcome.bookingId
      ? `/booking/payment/${outcome.bookingId}`
      : null;
  const url = new URL(retryPath ?? "/booking/confirmation", request.nextUrl.origin);
  if (retryPath) return NextResponse.redirect(url, 303);
  url.searchParams.set("result", outcome.kind);
  if ("bookingId" in outcome && outcome.bookingId) {
    url.searchParams.set("booking", outcome.bookingId);
  }
  return NextResponse.redirect(url, 303);
}
