/**
 * Authenticated receipt PDF download (Requirements 20.3-20.5).
 * Access: the booking's customer, or staff with `invoices.view`.
 */
import { NextResponse, type NextRequest } from "next/server";
import { getSessionRequester, loadReceiptPdf } from "@/lib/invoices/invoice-service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(_req: NextRequest, ctx: { params: Promise<{ paymentId: string }> }) {
  const { paymentId } = await ctx.params;
  if (!UUID.test(paymentId)) return NextResponse.json({ error: "Receipt not found" }, { status: 404 });
  const result = await loadReceiptPdf(paymentId, await getSessionRequester());
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  return new NextResponse(new Uint8Array(result.pdf), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${result.filename}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
