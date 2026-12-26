/**
 * Guest reference + token API (Requirements 21.4-21.6).
 *
 * POST /api/guest/booking/{lookup|pay|cancel|invoice|receipt}
 * Body: { reference, token, ...action fields }. The token travels in the body
 * (not the URL) so it is not logged. Every failed verification returns the same
 * 404 body; a blocked IP gets 429.
 */
import { NextResponse, type NextRequest } from "next/server";
import {
  authorizeGuest,
  cancelGuestBooking,
  getGuestBookingView,
  loadGuestDocument,
  payGuestBooking,
} from "@/lib/guest/service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ACTIONS = new Set(["lookup", "pay", "cancel", "invoice", "receipt"]);
const NO_STORE = { "Cache-Control": "private, no-store" };

export async function POST(request: NextRequest, ctx: { params: Promise<{ action: string }> }) {
  const { action } = await ctx.params;
  if (!ACTIONS.has(action)) return NextResponse.json({ error: "Not found" }, { status: 404 });

  // An unreadable body is treated as missing credentials (a counted failure).
  let body: Record<string, unknown> = {};
  try {
    const parsed = await request.json();
    if (parsed && typeof parsed === "object") body = parsed as Record<string, unknown>;
  } catch {
    body = {};
  }

  const access = await authorizeGuest(request, { reference: body.reference, token: body.token });
  if (!access.ok) {
    return NextResponse.json(access.body, { status: access.status, headers: NO_STORE });
  }
  const booking = access.booking;

  switch (action) {
    case "lookup":
      return NextResponse.json(await getGuestBookingView(booking), { headers: NO_STORE });

    case "pay": {
      // No amount is read from the request; the server uses the price snapshot.
      const result = await payGuestBooking(booking, "paystack");
      if (!result.success) {
        return NextResponse.json({ error: result.error }, { status: 400, headers: NO_STORE });
      }
      return NextResponse.json(result.data, { headers: NO_STORE });
    }

    case "cancel": {
      const reason = typeof body.reason === "string" ? body.reason : null;
      const result = await cancelGuestBooking(booking, reason);
      if (!result.success) {
        return NextResponse.json({ error: result.error }, { status: 400, headers: NO_STORE });
      }
      return NextResponse.json(result, { headers: NO_STORE });
    }

    default: {
      // invoice | receipt
      const id = typeof body.id === "string" ? body.id : "";
      if (!UUID.test(id)) {
        return NextResponse.json({ error: "Document not found" }, { status: 404, headers: NO_STORE });
      }
      const doc = await loadGuestDocument(booking, action as "invoice" | "receipt", id);
      if (!doc.ok) {
        return NextResponse.json({ error: doc.error }, { status: doc.status, headers: NO_STORE });
      }
      return new NextResponse(new Uint8Array(doc.pdf), {
        status: 200,
        headers: {
          "Content-Type": "application/pdf",
          "Content-Disposition": `attachment; filename="${doc.filename}"`,
          ...NO_STORE,
        },
      });
    }
  }
}
