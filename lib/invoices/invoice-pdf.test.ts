import { it, expect } from "vitest";
import { renderInvoicePdf, renderReceiptPdf } from "./invoice-pdf";
import { buildInvoiceDocument, buildReceiptDocument } from "./invoice-core";
it("renders real PDFs", async () => {
  const doc = buildInvoiceDocument({ id:"1", booking_id:"b", number:"INV-2025-000001", kind:"invoice", references_invoice_id:null, created_at:"2025-03-05T10:00:00Z", data:{business_name:"X", base_kobo:100, line_items:[], total_kobo:100, amount_paid_kobo:50, balance_due_kobo:50}});
  const pdf = await renderInvoicePdf(doc);
  expect(pdf.subarray(0,4).toString()).toBe("%PDF");
  const r = await renderReceiptPdf(buildReceiptDocument({payment:{reference:"r",provider:"paystack",amount_kobo:5,currency:"NGN",status:"success",created_at:"2025-03-05T10:00:00Z"},bookingReference:"B",customerName:"A",business:{name:null,address:null}}));
  expect(r.subarray(0,4).toString()).toBe("%PDF");
});
