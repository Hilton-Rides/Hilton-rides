/**
 * Payment reconciliation cron. Requirements 18.1-18.4.
 * Secured by CRON_SECRET (Authorization: Bearer <secret> or x-cron-secret).
 */
import { NextResponse, type NextRequest } from "next/server";
import { timingSafeEqual } from "crypto";
import { reconcilePayments } from "@/lib/payments/reconcile";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

function isAuthorized(request: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false; // fail closed when unconfigured
  const auth = request.headers.get("authorization");
  const provided =
    (auth?.startsWith("Bearer ") ? auth.slice(7) : null) ?? request.headers.get("x-cron-secret");
  if (!provided) return false;
  const a = Buffer.from(provided);
  const b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
}

async function handle(request: NextRequest) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const summary = await reconcilePayments();
    return NextResponse.json({ ok: true, ...summary });
  } catch (err) {
    console.error("[cron/reconcile-payments] error:", err);
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}

// Vercel Cron issues GET; POST is allowed for manual/external schedulers.
export const GET = handle;
export const POST = handle;
