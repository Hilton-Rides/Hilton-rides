/**
 * Pure invoice / receipt rules (Requirements 20.1-20.9). No I/O, safe anywhere.
 * Amounts are integer kobo. The PDF renderer draws exactly what these builders
 * return, so the document content is testable without rendering.
 */

export type InvoiceKind = "invoice" | "credit_note" | "supplementary_invoice";

/** Stored `invoices` row, as read from the database. */
export interface InvoiceRow {
  id: string;
  booking_id: string;
  number: string;
  kind: InvoiceKind;
  references_invoice_id: string | null;
  data: Record<string, unknown>;
  created_at: string;
}

export interface DocumentLine {
  label: string;
  quantity?: number;
  amountKobo: number;
  /** True for lines shown for information that are not part of the total. */
  informational?: boolean;
}

export interface InvoiceDocument {
  kind: InvoiceKind;
  title: string;
  number: string;
  issuedAt: string;
  /** Number of the invoice a credit note / supplementary invoice corrects. */
  originalInvoiceNumber: string | null;
  businessName: string;
  businessAddress: string;
  bookingReference: string;
  customerName: string;
  vehicle: string;
  serviceType: string;
  pickupAt: string | null;
  returnAt: string | null;
  currency: string;
  lines: DocumentLine[];
  discountKobo: number;
  loyaltyDiscountKobo: number;
  taxKobo: number;
  totalKobo: number;
  amountPaidKobo: number;
  /** Null on credit notes and supplementary invoices (no running balance). */
  balanceDueKobo: number | null;
  description: string | null;
}

export interface ReceiptDocument {
  title: "Receipt";
  transactionReference: string;
  provider: string;
  amountKobo: number;
  currency: string;
  paidAt: string;
  businessName: string;
  businessAddress: string;
  bookingReference: string;
  customerName: string;
  invoiceNumber: string | null;
}

export const INVOICE_NUMBER_PATTERN = /^INV-\d{4}-\d{6}$/;
export const CREDIT_NOTE_NUMBER_PATTERN = /^CN-\d{4}-\d{6}$/;

const TITLES: Record<InvoiceKind, string> = {
  invoice: "Invoice",
  credit_note: "Credit note",
  supplementary_invoice: "Supplementary invoice",
};

const DEFAULT_BUSINESS_NAME = "Hilton Rides";

function str(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function kobo(value: unknown): number {
  const n = typeof value === "string" ? Number(value) : (value as number);
  return Number.isFinite(n) ? Math.trunc(n) : 0;
}

/** Format kobo as a currency string, e.g. 1234567 -> "NGN 12,345.67". */
export function formatKobo(amountKobo: number, currency = "NGN"): string {
  const negative = amountKobo < 0;
  const abs = Math.abs(Math.trunc(amountKobo));
  const whole = Math.floor(abs / 100)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  const minor = String(abs % 100).padStart(2, "0");
  return `${negative ? "-" : ""}${currency} ${whole}.${minor}`;
}

/** Format an ISO timestamp as a Lagos-time date, e.g. "05 Mar 2025". */
export function formatDocumentDate(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat("en-NG", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "Africa/Lagos",
  }).format(d);
}

/** 20.2 / 20.8: map a stored invoice row to the content printed on the PDF. */
export function buildInvoiceDocument(
  row: InvoiceRow,
  originalInvoiceNumber?: string | null,
): InvoiceDocument {
  const d = row.data ?? {};
  const rawLines = Array.isArray(d.line_items) ? (d.line_items as Record<string, unknown>[]) : [];
  const lines: DocumentLine[] = [];
  const baseKobo = d.base_kobo == null ? null : kobo(d.base_kobo);
  if (baseKobo !== null) lines.push({ label: "Base rental", amountKobo: baseKobo });
  for (const item of rawLines) {
    const itemKind = str(item.kind);
    if (itemKind === "tax") continue; // printed as the tax row
    const line: DocumentLine = {
      label: str(item.label, "Item"),
      amountKobo: kobo(item.amountKobo),
    };
    if (typeof item.quantity === "number" && item.quantity > 1) line.quantity = item.quantity;
    if (itemKind === "security_deposit") line.informational = true;
    lines.push(line);
  }
  const isInvoice = row.kind === "invoice";
  return {
    kind: row.kind,
    title: TITLES[row.kind] ?? "Invoice",
    number: row.number,
    issuedAt: str(d.issued_at, row.created_at),
    originalInvoiceNumber: originalInvoiceNumber ?? (str(d.original_invoice_number) || null),
    businessName: str(d.business_name) || DEFAULT_BUSINESS_NAME,
    businessAddress: str(d.business_address),
    bookingReference: str(d.booking_reference),
    customerName: str(d.customer_name, "Customer"),
    vehicle: str(d.vehicle),
    serviceType: str(d.service_type),
    pickupAt: str(d.pickup_at) || null,
    returnAt: str(d.return_at) || null,
    currency: str(d.currency, "NGN"),
    lines,
    discountKobo: kobo(d.discount_kobo),
    loyaltyDiscountKobo: kobo(d.loyalty_discount_kobo),
    taxKobo: kobo(d.tax_kobo),
    totalKobo: kobo(d.total_kobo),
    amountPaidKobo: kobo(d.amount_paid_kobo),
    balanceDueKobo: isInvoice ? kobo(d.balance_due_kobo) : null,
    description: str(d.description) || null,
  };
}

export interface ReceiptInput {
  payment: {
    reference: string;
    provider: string;
    amount_kobo: number | string;
    currency: string;
    status: string;
    created_at: string;
    updated_at?: string | null;
  };
  bookingReference: string;
  customerName: string | null;
  business: { name: string | null; address: string | null };
  invoiceNumber?: string | null;
}

/** Payment statuses for which money was received (and so a receipt exists). */
export const RECEIPT_PAYMENT_STATUSES = ["success", "partially_refunded", "refunded"] as const;

export function isReceiptEligible(status: string): boolean {
  return (RECEIPT_PAYMENT_STATUSES as readonly string[]).includes(status);
}

/** 20.3: receipt content for a succeeded payment. */
export function buildReceiptDocument(input: ReceiptInput): ReceiptDocument {
  const { payment } = input;
  return {
    title: "Receipt",
    transactionReference: payment.reference,
    provider: payment.provider,
    amountKobo: kobo(payment.amount_kobo),
    currency: payment.currency || "NGN",
    paidAt: payment.updated_at || payment.created_at,
    businessName: input.business.name?.trim() || DEFAULT_BUSINESS_NAME,
    businessAddress: input.business.address?.trim() ?? "",
    bookingReference: input.bookingReference,
    customerName: input.customerName?.trim() || "Customer",
    invoiceNumber: input.invoiceNumber ?? null,
  };
}

// ---------------------------------------------------------------------------
// Access (20.5)
// ---------------------------------------------------------------------------

/**
 * Who is asking. `guest` is the hook for guest reference + token access
 * (task 22): the guest route verifies the token against the booking and passes
 * `verifiedBookingId`; the decision below only accepts a matching booking.
 */
export type DocumentRequester =
  | { kind: "user"; userId: string; canViewAllInvoices: boolean }
  | { kind: "guest"; verifiedBookingId: string };

export function canAccessBookingDocument(
  requester: DocumentRequester | null,
  booking: { id: string; customer_id: string | null },
): boolean {
  if (!requester) return false;
  if (requester.kind === "guest") return requester.verifiedBookingId === booking.id;
  if (requester.canViewAllInvoices) return true;
  return booking.customer_id !== null && booking.customer_id === requester.userId;
}

/** Safe download filename, e.g. "INV-2025-000001.pdf". */
export function documentFilename(number: string): string {
  return `${number.replace(/[^A-Za-z0-9._-]/g, "_")}.pdf`;
}

export function refundSourceKey(refundId: string): string {
  return `refund:${refundId}`;
}

export function adjustmentSourceKey(bookingId: string, adjustmentId: string): string {
  return `adjustment:${bookingId}:${adjustmentId}`;
}
