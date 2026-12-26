/**
 * Fixtures and concurrency helpers for the payment-confirmation race tests
 * (task 18.5). Additive: nothing in the harness, shim or seed files changed.
 * Runs on the superuser pool; call only after all migrations are applied.
 */
import { randomUUID } from "node:crypto";
import { createBooking, createUser, createVehicle } from "./seed";
import type { TestDb } from "./harness";

export interface PaymentFixture {
  customerId: string;
  vehicleId: string;
  bookingId: string;
  paymentId: string;
  reference: string;
  /** booking.total_amount in kobo */
  totalKobo: number;
}

export interface SeedPaymentOptions {
  /** bookings.total_amount in NGN. Default 100000 (=> 2000 loyalty points). */
  totalAmount?: number;
  /** Opening loyalty balance of the customer. Default 0. */
  loyaltyPoints?: number;
  /** bookings.loyalty_discount in NGN (= points to redeem). Default 0. */
  loyaltyDiscount?: number;
  /** payments.amount_kobo. Default: the full total. */
  paymentKobo?: number;
  paymentStatus?: string;
  /** Snapshot quote.amountDueNowKobo (deposit plans). No snapshot row when omitted. */
  dueNowKobo?: number;
  bookingStatus?: string;
  reference?: string;
}

/**
 * One customer, one vehicle, one booking (awaiting_payment by default) and one
 * pending payment row. Every fixture has its own customer and vehicle so
 * fixtures never share loyalty balances or vehicle windows.
 */
export async function seedAwaitingPayment(db: TestDb, o: SeedPaymentOptions = {}): Promise<PaymentFixture> {
  const totalAmount = o.totalAmount ?? 100000;
  const customer = await createUser(db, { fullName: "Race Customer" });
  const vehicleId = await createVehicle(db);
  const bookingId = await createBooking(db, {
    customerId: customer.id,
    vehicleId,
    status: o.bookingStatus ?? "awaiting_payment",
    basePrice: totalAmount,
    totalAmount,
  });
  if (o.loyaltyPoints !== undefined) {
    await db.query("UPDATE profiles SET loyalty_points = $2 WHERE id = $1", [customer.id, o.loyaltyPoints]);
  }
  if (o.loyaltyDiscount !== undefined) {
    await db.query("UPDATE bookings SET loyalty_discount = $2 WHERE id = $1", [bookingId, o.loyaltyDiscount]);
  }
  if (o.dueNowKobo !== undefined) {
    await db.query(
      "INSERT INTO booking_price_snapshots (booking_id, quote) VALUES ($1, $2::jsonb)",
      [bookingId, JSON.stringify({ amountDueNowKobo: o.dueNowKobo, lineItems: [], baseKobo: totalAmount * 100 })],
    );
  }
  const totalKobo = totalAmount * 100;
  const reference = o.reference ?? `PAY-${randomUUID()}`;
  const paymentId = await insertPayment(db, bookingId, reference, o.paymentKobo ?? totalKobo, o.paymentStatus ?? "pending");
  return { customerId: customer.id, vehicleId, bookingId, paymentId, reference, totalKobo };
}

export async function insertPayment(
  db: TestDb,
  bookingId: string,
  reference: string,
  amountKobo: number,
  status = "pending",
): Promise<string> {
  const r = await db.query(
    `INSERT INTO payments (booking_id, provider, reference, amount_kobo, status)
     VALUES ($1, 'paystack', $2, $3, $4) RETURNING id`,
    [bookingId, reference, amountKobo, status],
  );
  return r.rows[0].id as string;
}

/** Shape returned by confirm_booking_tx (migration 017). */
export interface ConfirmResult {
  booking_id: string | null;
  payment_id?: string;
  confirmed: boolean;
  already_confirmed: boolean;
  invoice_id: string | null;
  code?: string;
  paid?: boolean;
  outstanding_kobo?: number;
}

/** Calls confirm_booking_tx as service_role in its own transaction (like one RPC call). */
export async function confirmAsService(db: TestDb, reference: string, gate?: () => Promise<void>): Promise<ConfirmResult> {
  return db.asServiceRole(async (s) => {
    if (gate) await gate();
    const r = await s.query("SELECT confirm_booking_tx($1) AS r", [reference]);
    return r.rows[0].r as ConfirmResult;
  });
}

/**
 * Start barrier: each worker opens its connection and transaction first, then
 * calls the returned function; all calls resolve together when `parties`
 * workers have arrived, so the real statements start at the same moment.
 */
export function startBarrier(parties: number): () => Promise<void> {
  let arrived = 0;
  let open!: () => void;
  const gate = new Promise<void>((resolve) => {
    open = resolve;
  });
  return () => {
    if (++arrived >= parties) open();
    return gate;
  };
}

export interface BookingState {
  bookingStatus: string;
  outstandingAmount: string;
  paymentStatuses: string[];
  confirmedHistoryRows: number;
  earnedRows: number;
  redeemedRows: number;
  loyaltyPoints: number;
  invoices: { id: string; number: string; kind: string }[];
}

/** Reads everything a confirmation can touch, via the superuser pool. */
export async function readBookingState(db: TestDb, f: Pick<PaymentFixture, "bookingId" | "customerId">): Promise<BookingState> {
  const [b, pays, hist, loy, pts, inv] = await Promise.all([
    db.query("SELECT status, outstanding_amount::text AS outstanding FROM bookings WHERE id = $1", [f.bookingId]),
    db.query("SELECT status FROM payments WHERE booking_id = $1 ORDER BY created_at, reference", [f.bookingId]),
    db.query(
      "SELECT count(*)::int AS n FROM booking_status_history WHERE booking_id = $1 AND to_status = 'confirmed'",
      [f.bookingId],
    ),
    db.query(
      "SELECT transaction_type, count(*)::int AS n FROM loyalty_transactions WHERE booking_id = $1 GROUP BY 1",
      [f.bookingId],
    ),
    db.query("SELECT loyalty_points FROM profiles WHERE id = $1", [f.customerId]),
    db.query("SELECT id, number, kind FROM invoices WHERE booking_id = $1 ORDER BY number", [f.bookingId]),
  ]);
  const count = (type: string) => (loy.rows.find((r) => r.transaction_type === type)?.n as number | undefined) ?? 0;
  return {
    bookingStatus: b.rows[0].status,
    outstandingAmount: b.rows[0].outstanding,
    paymentStatuses: pays.rows.map((r) => r.status as string),
    confirmedHistoryRows: hist.rows[0].n,
    earnedRows: count("earned"),
    redeemedRows: count("redeemed"),
    loyaltyPoints: pts.rows[0].loyalty_points,
    invoices: inv.rows as BookingState["invoices"],
  };
}

/** Number of values drawn from invoice_number_seq so far. */
export async function invoiceSeqDrawn(db: TestDb): Promise<number> {
  const r = await db.query("SELECT CASE WHEN is_called THEN last_value ELSE 0 END::bigint AS n FROM invoice_number_seq");
  return Number(r.rows[0].n);
}

/** Polls until `check` is true or the timeout passes. */
export async function waitUntil(check: () => Promise<boolean>, timeoutMs = 15_000, stepMs = 25): Promise<void> {
  const end = Date.now() + timeoutMs;
  while (Date.now() < end) {
    if (await check()) return;
    await new Promise((r) => setTimeout(r, stepMs));
  }
  throw new Error(`waitUntil timed out after ${timeoutMs}ms`);
}
