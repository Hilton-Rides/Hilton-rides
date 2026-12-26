/**
 * Provider refund submission (Requirement 19.4). Server-only; amounts in kobo.
 * Paystack is primary. Flutterwave refunds need the provider transaction id
 * saved on the payment by processSuccessfulCharge.
 */
import "server-only";

export type ProviderRefundResult =
  | { ok: true; providerRef: string; processed: boolean }
  | { ok: false; rejected: boolean; reason: string };

export interface SubmitRefundInput {
  provider: string;
  paymentReference: string;
  providerTransactionId?: string | null;
  amountKobo: number;
  note?: string;
}

/**
 * `rejected: true` means the provider definitively refused the refund
 * (mark Failed). `rejected: false` is a transport/config problem where the
 * outcome is unknown or nothing was sent, so the refund may be retried.
 */
export async function submitProviderRefund(
  input: SubmitRefundInput,
): Promise<ProviderRefundResult> {
  if (input.provider === "paystack") return submitPaystack(input);
  if (input.provider === "flutterwave") return submitFlutterwave(input);
  return { ok: false, rejected: true, reason: `Unsupported provider: ${input.provider}` };
}

async function submitPaystack(input: SubmitRefundInput): Promise<ProviderRefundResult> {
  const key = process.env.PAYSTACK_SECRET_KEY;
  if (!key) return { ok: false, rejected: false, reason: "PAYSTACK_SECRET_KEY is not set" };
  try {
    const res = await fetch("https://api.paystack.co/refund", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        transaction: input.paymentReference,
        amount: input.amountKobo,
        merchant_note: input.note,
      }),
    });
    const body = await res.json().catch(() => ({}));
    if (res.ok && body?.status && body.data) {
      const status = String(body.data.status ?? "").toLowerCase();
      if (status === "failed") {
        return { ok: false, rejected: true, reason: body.message ?? "Refund failed" };
      }
      const ref = body.data.id ?? body.data.refund_reference ?? body.data.transaction?.id;
      if (ref == null) return { ok: false, rejected: false, reason: "No refund reference returned" };
      return { ok: true, providerRef: String(ref), processed: status === "processed" };
    }
    // 4xx = definitive rejection; 5xx = unknown outcome.
    return {
      ok: false,
      rejected: res.status >= 400 && res.status < 500,
      reason: body?.message ?? `Paystack refund error (${res.status})`,
    };
  } catch (error) {
    return {
      ok: false,
      rejected: false,
      reason: error instanceof Error ? error.message : "Paystack refund request failed",
    };
  }
}

async function submitFlutterwave(input: SubmitRefundInput): Promise<ProviderRefundResult> {
  const key = process.env.FLUTTERWAVE_SECRET_KEY;
  if (!key) return { ok: false, rejected: false, reason: "FLUTTERWAVE_SECRET_KEY is not set" };
  if (!input.providerTransactionId) {
    return { ok: false, rejected: true, reason: "Missing Flutterwave transaction id" };
  }
  try {
    const res = await fetch(
      `https://api.flutterwave.com/v3/transactions/${encodeURIComponent(input.providerTransactionId)}/refund`,
      {
        method: "POST",
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
        // Flutterwave takes major units.
        body: JSON.stringify({ amount: input.amountKobo / 100 }),
      },
    );
    const body = await res.json().catch(() => ({}));
    if (res.ok && body?.status === "success" && body.data?.id != null) {
      const status = String(body.data.status ?? "").toLowerCase();
      return { ok: true, providerRef: String(body.data.id), processed: status === "completed" };
    }
    return {
      ok: false,
      rejected: res.status >= 400 && res.status < 500,
      reason: body?.message ?? `Flutterwave refund error (${res.status})`,
    };
  } catch (error) {
    return {
      ok: false,
      rejected: false,
      reason: error instanceof Error ? error.message : "Flutterwave refund request failed",
    };
  }
}
