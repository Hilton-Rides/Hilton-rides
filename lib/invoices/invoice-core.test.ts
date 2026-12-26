import { describe, expect, it } from "vitest";
import * as fc from "fast-check";
import {
  CREDIT_NOTE_NUMBER_PATTERN,
  INVOICE_NUMBER_PATTERN,
  buildInvoiceDocument,
  buildReceiptDocument,
  canAccessBookingDocument,
  documentFilename,
  formatKobo,
  isReceiptEligible,
  refundSourceKey,
  type InvoiceRow,
} from "./invoice-core";

const invoiceRow: InvoiceRow = {
  id: "i1",
  booking_id: "b1",
  number: "INV-2025-000001",
  kind: "invoice",
  references_invoice_id: null,
  created_at: "2025-03-05T10:00:00Z",
  data: {
    business_name: "Hilton Rides Ltd",
    business_address: "1 Marina, Lagos",
    booking_reference: "HR-ABC123",
    customer_name: "Ada Obi",
    vehicle: "Toyota Camry 2022",
    service_type: "self_drive",
    pickup_at: "2025-04-01T09:00:00Z",
    return_at: "2025-04-03T09:00:00Z",
    currency: "NGN",
    base_kobo: 5000000,
    line_items: [
      { kind: "chauffeur", label: "Chauffeur fee", amountKobo: 1000000 },
      { kind: "extra", label: "Child seat", amountKobo: 200000, quantity: 2 },
      { kind: "tax", label: "Tax (7.5%)", amountKobo: 465000 },
      { kind: "security_deposit", label: "Security deposit", amountKobo: 5000000 },
    ],
    discount_kobo: 100000,
    loyalty_discount_kobo: 0,
    tax_kobo: 465000,
    total_kobo: 6665000,
    amount_paid_kobo: 3000000,
    balance_due_kobo: 3665000,
    issued_at: "2025-03-05T10:00:00Z",
  },
};

describe("buildInvoiceDocument (20.2, 20.8)", () => {
  const doc = buildInvoiceDocument(invoiceRow);

  it("carries every required field", () => {
    expect(doc.businessName).toBe("Hilton Rides Ltd");
    expect(doc.businessAddress).toBe("1 Marina, Lagos");
    expect(doc.bookingReference).toBe("HR-ABC123");
    expect(doc.customerName).toBe("Ada Obi");
    expect(doc.vehicle).toBe("Toyota Camry 2022");
    expect(doc.serviceType).toBe("self_drive");
    expect(doc.pickupAt).toBeTruthy();
    expect(doc.totalKobo).toBe(6665000);
    expect(doc.amountPaidKobo).toBe(3000000);
    expect(doc.balanceDueKobo).toBe(3665000);
    expect(doc.discountKobo).toBe(100000);
    expect(doc.taxKobo).toBe(465000);
  });

  it("lists base and line items, tax only as the tax row, deposit as informational", () => {
    expect(doc.lines.map((l) => l.label)).toEqual([
      "Base rental",
      "Chauffeur fee",
      "Child seat",
      "Security deposit",
    ]);
    expect(doc.lines.find((l) => l.label === "Child seat")?.quantity).toBe(2);
    expect(doc.lines.find((l) => l.label === "Security deposit")?.informational).toBe(true);
  });

  it("builds a credit note with no balance and a signed total", () => {
    const note = buildInvoiceDocument(
      {
        ...invoiceRow,
        number: "CN-2025-000002",
        kind: "credit_note",
        references_invoice_id: "i1",
        data: { ...invoiceRow.data, base_kobo: undefined, line_items: [], total_kobo: -500000, original_invoice_number: "INV-2025-000001" },
      },
      null,
    );
    expect(note.title).toBe("Credit note");
    expect(note.balanceDueKobo).toBeNull();
    expect(note.totalKobo).toBe(-500000);
    expect(note.originalInvoiceNumber).toBe("INV-2025-000001");
  });
});

describe("receipt (20.3)", () => {
  it("lists reference, provider, amount and date", () => {
    const r = buildReceiptDocument({
      payment: {
        reference: "HR-PAY-1",
        provider: "paystack",
        amount_kobo: "3000000",
        currency: "NGN",
        status: "success",
        created_at: "2025-03-05T10:00:00Z",
        updated_at: "2025-03-05T10:05:00Z",
      },
      bookingReference: "HR-ABC123",
      customerName: null,
      business: { name: null, address: null },
    });
    expect(r).toMatchObject({
      transactionReference: "HR-PAY-1",
      provider: "paystack",
      amountKobo: 3000000,
      paidAt: "2025-03-05T10:05:00Z",
      customerName: "Customer",
    });
  });
  it("only succeeded payments get receipts", () => {
    expect(isReceiptEligible("success")).toBe(true);
    expect(isReceiptEligible("refunded")).toBe(true);
    expect(isReceiptEligible("pending")).toBe(false);
    expect(isReceiptEligible("amount_mismatch")).toBe(false);
  });
});

describe("access (20.5)", () => {
  const booking = { id: "b1", customer_id: "u1" };
  it("allows the owner and staff, rejects others and signed-out callers", () => {
    expect(canAccessBookingDocument({ kind: "user", userId: "u1", canViewAllInvoices: false }, booking)).toBe(true);
    expect(canAccessBookingDocument({ kind: "user", userId: "u2", canViewAllInvoices: false }, booking)).toBe(false);
    expect(canAccessBookingDocument({ kind: "user", userId: "u2", canViewAllInvoices: true }, booking)).toBe(true);
    expect(canAccessBookingDocument(null, booking)).toBe(false);
  });
  it("guest bookings (no customer) are not reachable by a signed-in non-staff user", () => {
    expect(canAccessBookingDocument({ kind: "user", userId: "u1", canViewAllInvoices: false }, { id: "b2", customer_id: null })).toBe(false);
  });
  it("guest hook accepts only the verified booking", () => {
    expect(canAccessBookingDocument({ kind: "guest", verifiedBookingId: "b1" }, booking)).toBe(true);
    expect(canAccessBookingDocument({ kind: "guest", verifiedBookingId: "b9" }, booking)).toBe(false);
  });
});

describe("helpers", () => {
  it("number patterns", () => {
    expect(INVOICE_NUMBER_PATTERN.test("INV-2025-000001")).toBe(true);
    expect(INVOICE_NUMBER_PATTERN.test("INV-25-1")).toBe(false);
    expect(CREDIT_NOTE_NUMBER_PATTERN.test("CN-2025-000042")).toBe(true);
  });
  it("formats kobo", () => {
    expect(formatKobo(1234567)).toBe("NGN 12,345.67");
    expect(formatKobo(-500000)).toBe("-NGN 5,000.00");
    expect(formatKobo(5)).toBe("NGN 0.05");
  });
  it("source key is stable per refund", () => {
    expect(refundSourceKey("r1")).toBe(refundSourceKey("r1"));
    expect(refundSourceKey("r1")).not.toBe(refundSourceKey("r2"));
  });
  it("filenames are safe", () => {
    fc.assert(
      fc.property(fc.string(), (s) => /^[A-Za-z0-9._-]*\.pdf$/.test(documentFilename(s))),
    );
  });
  it("formatKobo round-trips the digits for any non-negative amount", () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 1e12 }), (n) => {
        const out = formatKobo(n).replace(/[^0-9]/g, "");
        return Number(out) === n;
      }),
    );
  });
});
