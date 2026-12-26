/**
 * Stateful in-memory stand-in for the Supabase client, used by the
 * book -> pay -> webhook -> invoice integration suite.
 *
 * Unlike lib/actions/__tests__/supabase-mock.ts (canned per-table results),
 * this keeps real rows, applies filters, enforces the unique keys the payment
 * flow depends on, and emulates the three RPCs the flow calls:
 *   create_booking_tx      (supabase/migrations/010a_create_booking_tx.sql)
 *   transition_booking_tx  (supabase/migrations/010b_transition_booking_tx.sql)
 *   confirm_booking_tx     (supabase/migrations/012_confirm_booking_tx.sql)
 *
 * IMPORTANT: this is an emulator, not Postgres. It proves the TypeScript
 * orchestration (action -> provider -> webhook route -> processor -> RPC call
 * contract). It cannot prove the SQL itself (row locks, exclusion constraint,
 * unique indexes, sequence). Those need a real local Supabase run.
 */
import { randomUUID } from "node:crypto";
import { canTransition } from "@/lib/booking/status";
import { generateReference } from "@/lib/booking/reference";

type Row = Record<string, any>;
type Result = { data: any; error: any; count?: number };

/** Columns that must be unique per table (Postgres unique constraints/indexes). */
const UNIQUE: Record<string, string[]> = {
  payments: ["reference"],
  webhook_events: ["event_key"],
  invoices: ["number"],
  bookings: ["reference_number"],
};

const BLOCKING = ["pending", "awaiting_payment", "confirmed", "assigned", "active", "in_progress"];
const CONFIRMED_OR_LATER = ["confirmed", "assigned", "active", "in_progress", "completed"];

export class InMemoryDb {
  tables: Record<string, Row[]> = {};
  /** Every rpc call, in order, for assertions. */
  rpcLog: { name: string; args: Row }[] = [];
  private invoiceSeq = 0;

  constructor(seed: Record<string, Row[]> = {}) {
    for (const [name, rows] of Object.entries(seed)) {
      this.tables[name] = rows.map((r) => ({ ...r }));
    }
  }

  rows(table: string): Row[] {
    return (this.tables[table] ??= []);
  }

  // ------------------------------------------------------------------ client
  client(extra: Record<string, unknown> = {}) {
    return {
      from: (table: string) => new Query(this, table),
      rpc: async (name: string, args: Row) => this.rpc(name, args),
      ...extra,
    } as any;
  }

  insertRow(table: string, row: Row): { row?: Row; error?: any } {
    const stored: Row = { id: randomUUID(), created_at: new Date().toISOString(), ...row };
    for (const col of UNIQUE[table] ?? []) {
      if (stored[col] != null && this.rows(table).some((r) => r[col] === stored[col])) {
        return {
          error: { code: "23505", message: `duplicate key value violates unique constraint on ${table}.${col}` },
        };
      }
    }
    this.rows(table).push(stored);
    return { row: stored };
  }

  // --------------------------------------------------------------------- rpc
  private async rpc(name: string, args: Row): Promise<Result> {
    this.rpcLog.push({ name, args });
    // Each body runs synchronously: that stands in for the row locks the SQL
    // takes, so concurrent callers serialise just as they do in Postgres.
    switch (name) {
      case "create_booking_tx":
        return { data: this.createBookingTx(args), error: null };
      case "transition_booking_tx":
        return { data: this.transitionBookingTx(args), error: null };
      case "confirm_booking_tx":
        return { data: this.confirmBookingTx(args.p_payment_reference), error: null };
      default:
        return { data: null, error: { message: `unexpected rpc ${name}` } };
    }
  }

  private setting(key: string, fallback: number): number {
    const row = this.rows("system_settings").find((r) => r.key === key);
    return row ? Number(row.value) : fallback;
  }

  private history(bookingId: string, from: string | null, to: string, reason: string | null) {
    this.insertRow("booking_status_history", {
      booking_id: bookingId,
      from_status: from,
      to_status: to,
      reason,
    });
  }

  private createBookingTx(a: Row): Row {
    const now = Date.now();
    const holdMin = this.setting("hold_duration_minutes", 30);
    const bufferMin = this.setting("buffer_minutes", 60);
    const quote = a.p_quote as Row;
    const total = Number(quote.totalKobo);
    const due = Number(quote.amountDueNowKobo ?? total);
    if (!Number.isFinite(total) || due < 0 || due > total) {
      throw new Error("p_quote has missing or invalid amounts");
    }
    const occStart = new Date(a.p_pickup_at).getTime() - bufferMin * 60_000;
    const occEnd = new Date(a.p_return_at).getTime() + bufferMin * 60_000;

    // Exclusion constraint: overlapping occupied window on the same vehicle.
    const clash = this.rows("bookings").some(
      (b) =>
        b.vehicle_id === a.p_vehicle_id &&
        BLOCKING.includes(b.status) &&
        !(b.status === "pending" || b.status === "awaiting_payment"
          ? b.hold_expires_at && new Date(b.hold_expires_at).getTime() <= now
          : false) &&
        new Date(b.occupied_start).getTime() < occEnd &&
        occStart < new Date(b.occupied_end).getTime(),
    );
    if (clash) return { ok: false, code: "VEHICLE_UNAVAILABLE" };

    const holdExpires = new Date(now + holdMin * 60_000).toISOString();
    const { row: booking } = this.insertRow("bookings", {
      customer_id: a.p_customer_id,
      vehicle_id: a.p_vehicle_id,
      service_type: a.p_service_type,
      pickup_at: a.p_pickup_at,
      return_at: a.p_return_at,
      occupied_start: new Date(occStart).toISOString(),
      occupied_end: new Date(occEnd).toISOString(),
      reference_number: generateReference(new Date(now)),
      guest_info: a.p_guest_info ?? {},
      base_price: Number(quote.baseKobo) / 100,
      loyalty_discount: Number(quote.loyaltyDiscountKobo ?? 0) / 100,
      total_amount: total / 100,
      payment_plan: due < total ? "deposit_payment" : "full_payment",
      outstanding_amount: (total - due) / 100,
      status: "pending",
      hold_expires_at: holdExpires,
    });
    this.insertRow("booking_price_snapshots", { booking_id: booking!.id, quote });
    this.history(booking!.id, null, "pending", "Booking created");
    return {
      ok: true,
      booking_id: booking!.id,
      reference_number: booking!.reference_number,
      hold_expires_at: holdExpires,
    };
  }

  private transitionBookingTx(a: Row): Row {
    const b = this.rows("bookings").find((r) => r.id === a.p_booking_id);
    if (!b) return { ok: false, code: "BOOKING_NOT_FOUND" };
    if (!canTransition(b.status, a.p_to_status, a.p_actor)) {
      return { ok: false, code: "INVALID_TRANSITION", from_status: b.status, to_status: a.p_to_status };
    }
    const from = b.status;
    b.status = a.p_to_status;
    this.history(b.id, from, a.p_to_status, a.p_reason ?? null);
    return { ok: true, booking_id: b.id, from_status: from, to_status: a.p_to_status };
  }

  /** Mirrors 012_confirm_booking_tx.sql step for step. */
  private confirmBookingTx(reference: string): Row {
    const pay = this.rows("payments").find((p) => p.reference === reference);
    if (!pay) {
      return { booking_id: null, confirmed: false, already_confirmed: false, invoice_id: null, code: "PAYMENT_NOT_FOUND" };
    }
    const booking = this.rows("bookings").find((b) => b.id === pay.booking_id)!;
    const prev = booking.status;
    const wasConfirmed = CONFIRMED_OR_LATER.includes(prev);
    const existingInvoice = () =>
      this.rows("invoices").find((i) => i.booking_id === booking.id && i.kind === "invoice");

    if (["amount_mismatch", "refunded"].includes(pay.status)) {
      return {
        booking_id: booking.id, payment_id: pay.id, confirmed: wasConfirmed, already_confirmed: wasConfirmed,
        invoice_id: existingInvoice()?.id ?? null, code: "PAYMENT_NOT_CONFIRMABLE",
      };
    }
    if (["refunded", "no_show"].includes(prev)) {
      return {
        booking_id: booking.id, payment_id: pay.id, confirmed: false, already_confirmed: false,
        invoice_id: existingInvoice()?.id ?? null, code: "BOOKING_NOT_CONFIRMABLE",
      };
    }

    // 1. payment -> success
    if (["pending", "failed", "abandoned"].includes(pay.status)) pay.status = "success";

    // 2. totals from succeeded payments
    const paid = this.rows("payments")
      .filter((p) => p.booking_id === booking.id && ["success", "partially_refunded"].includes(p.status))
      .reduce((s, p) => s + Number(p.amount_kobo), 0);
    const totalKobo = Math.round(booking.total_amount * 100);
    const snap = this.rows("booking_price_snapshots").find((s) => s.booking_id === booking.id);
    const dueKobo = Math.min(Number(snap?.quote?.amountDueNowKobo ?? totalKobo), totalKobo);
    const outstanding = Math.max(totalKobo - paid, 0);
    booking.outstanding_amount = outstanding / 100;

    // 3. confirm once the amount due now is covered
    let confirmed = wasConfirmed;
    if (!wasConfirmed) {
      if (paid < dueKobo) {
        return {
          booking_id: booking.id, payment_id: pay.id, confirmed: false, already_confirmed: false,
          invoice_id: existingInvoice()?.id ?? null, code: "DEPOSIT_NOT_REACHED", paid: false,
          outstanding_kobo: outstanding,
        };
      }
      booking.status = "confirmed";
      this.history(booking.id, prev, "confirmed", `Payment verified: ${reference}`);

      // 4. loyalty, each guarded by an existing transaction row
      const txs = this.rows("loyalty_transactions");
      const profile = this.rows("profiles").find((p) => p.id === booking.customer_id);
      const redeem = Math.floor(booking.loyalty_discount);
      if (redeem > 0 && profile && !txs.some((t) => t.booking_id === booking.id && t.transaction_type === "redeemed")) {
        const n = Math.min(redeem, profile.loyalty_points ?? 0);
        if (n > 0) {
          profile.loyalty_points -= n;
          this.insertRow("loyalty_transactions", {
            customer_id: booking.customer_id, booking_id: booking.id, points_change: -n, transaction_type: "redeemed",
          });
        }
      }
      const earn = Math.floor(booking.total_amount * 0.02);
      if (earn > 0 && profile && !txs.some((t) => t.booking_id === booking.id && t.transaction_type === "earned")) {
        profile.loyalty_points = (profile.loyalty_points ?? 0) + earn;
        this.insertRow("loyalty_transactions", {
          customer_id: booking.customer_id, booking_id: booking.id, points_change: earn, transaction_type: "earned",
        });
      }
      confirmed = true;
    }

    // 5. invoice, once per booking
    let invoice = existingInvoice();
    if (confirmed && !invoice) {
      const year = new Date().getUTCFullYear();
      const res = this.insertRow("invoices", {
        booking_id: booking.id,
        kind: "invoice",
        number: `INV-${year}-${String(++this.invoiceSeq).padStart(6, "0")}`,
        data: {
          booking_reference: booking.reference_number,
          total_kobo: totalKobo,
          amount_paid_kobo: paid,
          balance_due_kobo: outstanding,
          line_items: snap?.quote?.lineItems ?? [],
        },
      });
      invoice = res.row;
    }

    return {
      booking_id: booking.id, payment_id: pay.id, confirmed, already_confirmed: wasConfirmed,
      invoice_id: invoice?.id ?? null, paid: outstanding === 0, outstanding_kobo: outstanding,
    };
  }
}

// ------------------------------------------------------------ query builder
type Filter = (r: Row) => boolean;

class Query implements PromiseLike<Result> {
  private op: "select" | "insert" | "update" | "delete" = "select";
  private filters: Filter[] = [];
  private payload: Row | Row[] | null = null;
  private selectCols: string | null = null;
  private limitN: number | null = null;
  private orderBy: { col: string; asc: boolean } | null = null;
  private head = false;
  private wantCount = false;

  constructor(private db: InMemoryDb, private table: string) {}

  select(cols = "*", opts?: { count?: string; head?: boolean }) {
    this.selectCols = cols;
    if (opts?.count) this.wantCount = true;
    if (opts?.head) this.head = true;
    return this;
  }
  insert(p: Row | Row[]) { this.op = "insert"; this.payload = p; return this; }
  update(p: Row) { this.op = "update"; this.payload = p; return this; }
  delete() { this.op = "delete"; return this; }
  eq(col: string, v: unknown) { this.filters.push((r) => r[col] === v); return this; }
  neq(col: string, v: unknown) { this.filters.push((r) => r[col] !== v); return this; }
  in(col: string, vs: unknown[]) { this.filters.push((r) => vs.includes(r[col])); return this; }
  gte(col: string, v: any) { this.filters.push((r) => r[col] >= v); return this; }
  lte(col: string, v: any) { this.filters.push((r) => r[col] <= v); return this; }
  order(col: string, o?: { ascending?: boolean }) { this.orderBy = { col, asc: o?.ascending !== false }; return this; }
  limit(n: number) { this.limitN = n; return this; }

  async single(): Promise<Result> {
    const r = await this.run();
    if (r.error) return r;
    const rows = r.data as Row[];
    if (rows.length !== 1) return { data: null, error: { code: "PGRST116", message: "expected one row" } };
    return { data: rows[0], error: null };
  }
  async maybeSingle(): Promise<Result> {
    const r = await this.run();
    if (r.error) return r;
    const rows = r.data as Row[];
    if (rows.length > 1) return { data: null, error: { code: "PGRST116", message: "multiple rows" } };
    return { data: rows[0] ?? null, error: null };
  }
  then<T1 = Result, T2 = never>(
    onfulfilled?: ((v: Result) => T1 | PromiseLike<T1>) | null,
    onrejected?: ((e: unknown) => T2 | PromiseLike<T2>) | null,
  ) {
    return this.run().then(onfulfilled, onrejected);
  }

  /** Apply the supported PostgREST embed: `customer:profiles!...(cols)`. */
  private project(row: Row): Row {
    const out = { ...row };
    if (this.selectCols?.includes("customer:profiles")) {
      out.customer = this.db.rows("profiles").find((p) => p.id === row.customer_id) ?? null;
    }
    return out;
  }

  private async run(): Promise<Result> {
    const match = (r: Row) => this.filters.every((f) => f(r));
    if (this.op === "insert") {
      const items = Array.isArray(this.payload) ? this.payload : [this.payload!];
      const stored: Row[] = [];
      for (const item of items) {
        const { row, error } = this.db.insertRow(this.table, item);
        if (error) return { data: null, error };
        stored.push(row!);
      }
      return { data: this.selectCols ? stored.map((r) => this.project(r)) : null, error: null };
    }
    if (this.op === "update") {
      const hit = this.db.rows(this.table).filter(match);
      for (const r of hit) Object.assign(r, this.payload);
      return { data: this.selectCols ? hit.map((r) => this.project(r)) : null, error: null };
    }
    if (this.op === "delete") {
      const keep = this.db.rows(this.table).filter((r) => !match(r));
      this.db.tables[this.table] = keep;
      return { data: null, error: null };
    }
    let rows = this.db.rows(this.table).filter(match);
    if (this.orderBy) {
      const { col, asc } = this.orderBy;
      rows = [...rows].sort((a, b) => (a[col] > b[col] ? 1 : a[col] < b[col] ? -1 : 0) * (asc ? 1 : -1));
    }
    if (this.limitN != null) rows = rows.slice(0, this.limitN);
    return {
      data: this.head ? null : rows.map((r) => this.project(r)),
      error: null,
      count: this.wantCount ? rows.length : undefined,
    };
  }
}
