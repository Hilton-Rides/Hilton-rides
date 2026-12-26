/**
 * Authenticated invoice / credit note PDF download (Requirements 20.4, 20.5).
 * Access: the booking's customer, or staff with `invoices.view`.
 * Guest reference + token access is added by the guest checkout task.
 */
import { NextResponse, type NextRequest } from "next/server";
import { getSessionRequester, loadInvoicePdf } from "@/lib/invoices/invoice-service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  if (!UUID.test(id)) return NextResponse.json({ error: "Invoice not found" }, { status: 404 });
  const result = await loadInvoicePdf(id, await getSessionRequester());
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
