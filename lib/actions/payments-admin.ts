"use server";
/**
 * Staff payments list (platform-foundation Requirement 18.6).
 * Gated on `payments.view`; reads go through the staff RLS policy.
 * Amount_Mismatch rows are listed first.
 */
import { guardPermission } from "@/lib/auth/with-permission";
import { createClient } from "@/lib/supabase/server";
import { sortPaymentsForStaff } from "@/lib/payments/reconcile-core";

export type PaymentListFilters = {
  status?: string;
  provider?: string;
  /** Inclusive day, YYYY-MM-DD (UTC). */
  startDate?: string;
  endDate?: string;
  bookingReference?: string;
};

export type PaymentListRow = {
  id: string;
  booking_id: string;
  booking_reference: string | null;
  provider: string;
  reference: string;
  amount_kobo: number;
  currency: string;
  purpose: string;
  status: string;
  created_at: string;
};

export type ActionResult<T> = { success: boolean; data?: T; error?: string };

const STATUSES = [
  "pending",
  "success",
  "failed",
  "abandoned",
  "amount_mismatch",
  "refunded",
  "partially_refunded",
];
const PROVIDERS = ["paystack", "flutterwave", "unknown"];
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
const LIMIT = 200;

function day(value: string | undefined, endExclusive = false): string | null {
  if (!value || !DAY_RE.test(value)) return null;
  const d = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(d.getTime())) return null;
  if (endExclusive) d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString();
}

export async function listPayments(
  filters: PaymentListFilters = {},
): Promise<ActionResult<PaymentListRow[]>> {
  const guard = await guardPermission("payments.view", "listPayments");
  if (!guard.ok) return { success: false, error: guard.error };

  try {
    const supabase = (await createClient()) as any;

    let bookingIds: string[] | null = null;
    const ref = filters.bookingReference?.trim();
    if (ref) {
      const escaped = ref.replace(/[\\%_]/g, (m) => `\\${m}`);
      const { data: bookings, error } = await supabase
        .from("bookings")
        .select("id")
        .ilike("reference_number", `%${escaped}%`)
        .limit(500);
      if (error) return { success: false, error: "Failed to load payments" };
      bookingIds = (bookings ?? []).map((b: { id: string }) => b.id);
      if (bookingIds!.length === 0) return { success: true, data: [] };
    }

    let query = supabase
      .from("payments")
      .select(
        "id, booking_id, provider, reference, amount_kobo, currency, purpose, status, created_at, booking:bookings(reference_number)",
      )
      .order("created_at", { ascending: false })
      .limit(LIMIT);

    if (filters.status && STATUSES.includes(filters.status)) {
      query = query.eq("status", filters.status);
    }
    if (filters.provider && PROVIDERS.includes(filters.provider)) {
      query = query.eq("provider", filters.provider);
    }
    const from = day(filters.startDate);
    const to = day(filters.endDate, true);
    if (from) query = query.gte("created_at", from);
    if (to) query = query.lt("created_at", to);
    if (bookingIds) query = query.in("booking_id", bookingIds);

    const { data, error } = await query;
    if (error) {
      console.error("listPayments error:", error.message);
      return { success: false, error: "Failed to load payments" };
    }

    const rows: PaymentListRow[] = (data ?? []).map((p: any) => ({
      id: p.id,
      booking_id: p.booking_id,
      booking_reference: p.booking?.reference_number ?? null,
      provider: p.provider,
      reference: p.reference,
      amount_kobo: Number(p.amount_kobo),
      currency: p.currency,
      purpose: p.purpose,
      status: p.status,
      created_at: p.created_at,
    }));
    return { success: true, data: sortPaymentsForStaff(rows) };
  } catch (err) {
    console.error("listPayments unexpected error:", err);
    return { success: false, error: "Failed to load payments" };
  }
}
