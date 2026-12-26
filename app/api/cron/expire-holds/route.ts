/**
 * Hold_Manager cron: cancels expired Pending/Awaiting_Payment bookings
 * (reason "hold_expired"). Requirements 9.3, 9.4.
 * Secured by CRON_SECRET (Authorization: Bearer <secret> or x-cron-secret).
 */
import { NextResponse, type NextRequest } from "next/server";
import { timingSafeEqual } from "crypto";
import { createServiceRoleClient } from "@/lib/supabase/service";

export const dynamic = "force-dynamic";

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
    const supabase = createServiceRoleClient();
    // expire_holds is not in the generated Database types until they are regenerated.
    const { data, error } = await (
      supabase as unknown as {
        rpc: (fn: string, args: Record<string, unknown>) => Promise<{ data: unknown; error: { message: string } | null }>;
      }
    ).rpc("expire_holds", { p_now: new Date().toISOString() });
    if (error) {
      console.error("[cron/expire-holds] failed:", error.message);
      return NextResponse.json({ error: "Failed to expire holds" }, { status: 500 });
    }
    const result = (data ?? {}) as { count?: number; cancelled?: string[] };
    return NextResponse.json({ ok: true, count: result.count ?? 0, cancelled: result.cancelled ?? [] });
  } catch (err) {
    console.error("[cron/expire-holds] error:", err);
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}

// Vercel Cron issues GET; POST is allowed for manual/external schedulers.
export const GET = handle;
export const POST = handle;
