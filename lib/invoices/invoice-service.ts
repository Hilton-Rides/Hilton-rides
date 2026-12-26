/**
 * Invoice_Service. Requirements: 20.1-20.9
 *
 *  - The first invoice is issued inside `confirm_booking_tx` (20.1, 20.2, 20.8).
 *  - Credit notes (processed refunds) and supplementary invoices (price
 *    adjustments) are new rows referencing the original invoice (20.7); issued
 *    rows are immutable at the database level (20.6, migration 016).
 *  - PDFs are rendered on demand from stored data (20.4); receipts are built
 *    from the payment row (20.3).
 *  - Downloads are limited to the booking's customer or staff with
 *    `invoices.view` (20.5). Guest reference + token access (task 22) plugs in
 *    through the `guest` requester variant of `loadInvoicePdf` / `loadReceiptPdf`.
 */
import "server-only";
import { guardPermission } from "@/lib/auth/with-permission";
import { getEffectivePermissions } from "@/lib/auth/server";
import { createClient } from "@/lib/supabase/server";
import { createServiceRoleClient } from "@/lib/supabase/service";
import {
  adjustmentSourceKey,
  buildInvoiceDocument,
  buildReceiptDocument,
  canAccessBookingDocument,
  documentFilename,
  isReceiptEligible,
  refundSourceKey,
  type DocumentRequester,
  type InvoiceRow,
} from "./invoice-core";
import { renderInvoicePdf, renderReceiptPdf } from "./invoice-pdf";

function db() {
  // invoices RPCs and tables are not in the generated Database types.
  return createServiceRoleClient() as any;
}

export type IssueResult =
  | { success: true; invoiceId: string; number: string; alreadyIssued: boolean }
  | { success: false; error: string; code?: string };

async function issueAdjustment(params: {
  bookingId: string;
  kind: "credit_note" | "supplementary_invoice";
  sourceKey: string;
  amountKobo: number;
  description: string | null;
}): Promise<IssueResult> {
  const { data, error } = await db().rpc("issue_adjustment_document_tx", {
    p_booking_id: params.bookingId,
    p_kind: params.kind,
    p_source_key: params.sourceKey,
    p_amount_kobo: params.amountKobo,
    p_description: params.description,
  });
  if (error || !data) {
    return { success: false, error: error?.message ?? "Could not issue document", code: "RPC_ERROR" };
  }
  if (!data.ok) return { success: false, error: String(data.code), code: String(data.code) };
  return {
    success: true,
    invoiceId: data.invoice_id,
    number: data.number,
    alreadyIssued: Boolean(data.already_issued),
  };
}

/**
 * 20.7: credit note for a processed refund. Idempotent per refund (the source
 * key is unique), so webhook redelivery and repeated markRefundProcessed calls
 * issue exactly one. Trusted server path: no permission check.
 */
export async function issueCreditNoteForRefund(refundId: string): Promise<IssueResult> {
  const supabase = db();
  const { data: refund, error } = await supabase
    .from("refunds")
    .select("id, booking_id, amount_kobo, reason, status")
    .eq("id", refundId)
    .maybeSingle();
  if (error) return { success: false, error: error.message };
  if (!refund) return { success: false, error: "Refund not found", code: "REFUND_NOT_FOUND" };
  if (refund.status !== "completed") {
    return { success: false, error: "Refund is not processed", code: "REFUND_NOT_PROCESSED" };
  }
  return issueAdjustment({
    bookingId: refund.booking_id,
    kind: "credit_note",
    sourceKey: refundSourceKey(refund.id),
    amountKobo: Number(refund.amount_kobo),
    description: refund.reason ? `Refund: ${refund.reason}` : "Refund",
  });
}

/**
 * 20.7: supplementary invoice for a price adjustment made after confirmation.
 * `adjustmentId` identifies the adjustment (idempotency key).
 */
export async function issueSupplementaryInvoice(input: {
  bookingId: string;
  adjustmentId: string;
  amountKobo: number;
  description: string;
}): Promise<IssueResult> {
  const guard = await guardPermission("invoices.create", "issueSupplementaryInvoice");
  if (!guard.ok) return { success: false, error: guard.error, code: "FORBIDDEN" };
  return issueAdjustment({
    bookingId: input.bookingId,
    kind: "supplementary_invoice",
    sourceKey: adjustmentSourceKey(input.bookingId, input.adjustmentId),
    amountKobo: input.amountKobo,
    description: input.description,
  });
}

/** Resolve the signed-in caller as a document requester, or null if signed out. */
export async function getSessionRequester(): Promise<DocumentRequester | null> {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  if (error || !user) return null;
  const permissions = await getEffectivePermissions(user.id, supabase);
  return { kind: "user", userId: user.id, canViewAllInvoices: permissions.has("invoices.view") };
}

export type PdfResult =
  | { ok: true; pdf: Buffer; filename: string }
  | { ok: false; status: 401 | 403 | 404; error: string };

async function businessInfo(supabase: any): Promise<{ name: string | null; address: string | null }> {
  const { data } = await supabase
    .from("system_settings")
    .select("key, value")
    .in("key", ["business_legal_name", "business_address"]);
  const map = new Map<string, unknown>(((data ?? []) as any[]).map((r) => [r.key, r.value]));
  const text = (k: string) => (typeof map.get(k) === "string" ? (map.get(k) as string) : null);
  return { name: text("business_legal_name"), address: text("business_address") };
}

/** 20.4 / 20.5: PDF for an invoice, credit note or supplementary invoice. */
export async function loadInvoicePdf(
  invoiceId: string,
  requester: DocumentRequester | null,
): Promise<PdfResult> {
  if (!requester) return { ok: false, status: 401, error: "Sign in to download invoices" };
  const supabase = db();
  const { data: row } = await supabase
    .from("invoices")
    .select("id, booking_id, number, kind, references_invoice_id, data, created_at")
    .eq("id", invoiceId)
    .maybeSingle();
  if (!row) return { ok: false, status: 404, error: "Invoice not found" };
  const { data: booking } = await supabase
    .from("bookings")
    .select("id, customer_id")
    .eq("id", row.booking_id)
    .maybeSingle();
  // Same response as "not found" so ids of other customers' invoices are not confirmed.
  if (!booking || !canAccessBookingDocument(requester, booking)) {
    return { ok: false, status: 404, error: "Invoice not found" };
  }
  let originalNumber: string | null = null;
  if (row.references_invoice_id) {
    const { data: original } = await supabase
      .from("invoices")
      .select("number")
      .eq("id", row.references_invoice_id)
      .maybeSingle();
    originalNumber = original?.number ?? null;
  }
  const doc = buildInvoiceDocument(row as InvoiceRow, originalNumber);
  return { ok: true, pdf: await renderInvoicePdf(doc), filename: documentFilename(row.number) };
}

/** 20.3 / 20.4 / 20.5: PDF receipt for a succeeded payment. */
export async function loadReceiptPdf(
  paymentId: string,
  requester: DocumentRequester | null,
): Promise<PdfResult> {
  if (!requester) return { ok: false, status: 401, error: "Sign in to download receipts" };
  const supabase = db();
  const { data: payment } = await supabase
    .from("payments")
    .select("id, booking_id, provider, reference, amount_kobo, currency, status, created_at, updated_at")
    .eq("id", paymentId)
    .maybeSingle();
  if (!payment || !isReceiptEligible(payment.status)) {
    return { ok: false, status: 404, error: "Receipt not found" };
  }
  const { data: booking } = await supabase
    .from("bookings")
    .select("id, customer_id, reference_number, guest_info")
    .eq("id", payment.booking_id)
    .maybeSingle();
  if (!booking || !canAccessBookingDocument(requester, booking)) {
    return { ok: false, status: 404, error: "Receipt not found" };
  }
  let customerName: string | null = booking.guest_info?.full_name ?? null;
  if (booking.customer_id) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("full_name")
      .eq("id", booking.customer_id)
      .maybeSingle();
    customerName = profile?.full_name ?? customerName;
  }
  const { data: invoice } = await supabase
    .from("invoices")
    .select("number")
    .eq("booking_id", booking.id)
    .eq("kind", "invoice")
    .maybeSingle();
  const doc = buildReceiptDocument({
    payment,
    bookingReference: booking.reference_number,
    customerName,
    business: await businessInfo(supabase),
    invoiceNumber: invoice?.number ?? null,
  });
  return {
    ok: true,
    pdf: await renderReceiptPdf(doc),
    filename: documentFilename(`receipt-${payment.reference}`),
  };
}
