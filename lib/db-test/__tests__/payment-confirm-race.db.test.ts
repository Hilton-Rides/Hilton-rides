/**
 * Task 18.5: a callback and a webhook racing on the same charge produce exactly
 * one payment success, one confirmation, one loyalty award and one invoice.
 *
 * **Validates: Requirements 17.5, 17.7**
 *
 * Runs the real migrations on a real PostgreSQL cluster. Every race uses
 * separate pool connections, each in its own transaction as service_role,
 * released together by a start barrier. Results are verified through the
 * superuser connection.
 *
 * Real here: confirm_booking_tx (migration 017 version), the unique indexes on
 * payments.reference, webhook_events.event_key and invoices, invoice_number_seq,
 * row locks, loyalty guards, EXECUTE grants.
 * Emulated here: the webhook handler's SQL sequence (insert event, on 23505 look
 * up `processed`, confirm, mark processed) is replayed by webhookDelivery()
 * below, mirroring lib/payments/webhook-processor.ts. The TypeScript code
 * itself (signature check, provider re-verification, amount comparison in
 * processSuccessfulCharge) is NOT executed in this file.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { startTestDb, stopTestDb, type TestDb } from "../index";
import {
  confirmAsService,
  insertPayment,
  invoiceSeqDrawn,
  readBookingState,
  seedAwaitingPayment,
  startBarrier,
  waitUntil,
  type ConfirmResult,
  type PaymentFixture,
} from "../payment-fixtures";

const UNIQUE_VIOLATION = "23505";
const INSUFFICIENT_PRIVILEGE = "42501";
const INVOICE_NUMBER = /^INV-\d{4}-\d{6}$/;

/** Parallel workers per race. Must stay below the harness pool size (20). */
const N = 12;
const ROUNDS = 5;

let db: TestDb;

beforeAll(async () => {
  db = await startTestDb();
  await db.applyMigrations();
}, 240_000);

afterAll(async () => {
  await stopTestDb(db);
});

// ------------------------------------------------------------------ helpers

type DeliveryOutcome = {
  path: "callback" | "webhook";
  /** webhook only: this delivery inserted the event row */
  wonEvent?: boolean;
  /** webhook only: duplicate of an already processed event, no work done */
  skipped?: boolean;
  result?: ConfirmResult;
};

/** Browser callback path: one confirm_booking_tx call. */
async function callbackDelivery(reference: string, gate: () => Promise<void>): Promise<DeliveryOutcome> {
  return { path: "callback", result: await confirmAsService(db, reference, gate) };
}

/**
 * Webhook path, as in lib/payments/webhook-processor.ts: every step is its own
 * transaction, exactly like separate PostgREST calls.
 */
async function webhookDelivery(eventKey: string, reference: string, gate: () => Promise<void>): Promise<DeliveryOutcome> {
  const ins = await db.asServiceRole(async (s) => {
    await gate();
    return s.attempt(
      `INSERT INTO webhook_events (provider, event_key, event_type, reference, processed, payload)
       VALUES ('paystack', $1, 'charge.success', $2, false, '{}'::jsonb)`,
      [eventKey, reference],
    );
  });
  if (!ins.ok && ins.code !== UNIQUE_VIOLATION) throw new Error(`event insert failed: ${ins.message}`);

  if (!ins.ok) {
    const seen = await db.asServiceRole((s) =>
      s.query("SELECT processed FROM webhook_events WHERE event_key = $1", [eventKey]),
    );
    if (seen.rows[0]?.processed) return { path: "webhook", wonEvent: false, skipped: true };
  }
  const result = await confirmAsService(db, reference);
  await db.asServiceRole((s) =>
    s.query("UPDATE webhook_events SET processed = true WHERE event_key = $1", [eventKey]),
  );
  return { path: "webhook", wonEvent: ins.ok, skipped: false, result };
}

/** All confirm results of one race agree on the booking, and none errored. */
function expectIdempotentResults(outcomes: DeliveryOutcome[], f: PaymentFixture) {
  const results = outcomes.flatMap((o) => (o.result ? [o.result] : []));
  expect(results.length).toBeGreaterThan(0);
  for (const r of results) {
    expect(r.booking_id).toBe(f.bookingId);
    expect(r.confirmed).toBe(true);
    expect(r.code).toBeUndefined();
  }
  // Exactly one call performed the confirmation; the rest saw it already done.
  expect(results.filter((r) => !r.already_confirmed)).toHaveLength(1);
  expect(new Set(results.map((r) => r.invoice_id)).size).toBe(1);
}

async function expectSingleEffect(f: PaymentFixture, opening: { points: number; discount: number; totalAmount: number }) {
  const st = await readBookingState(db, f);
  const earned = Math.floor(opening.totalAmount * 0.02);
  expect(st.bookingStatus).toBe("confirmed");
  expect(st.paymentStatuses).toEqual(["success"]);
  expect(st.confirmedHistoryRows).toBe(1);
  expect(st.earnedRows).toBe(1);
  expect(st.redeemedRows).toBe(opening.discount > 0 ? 1 : 0);
  expect(st.loyaltyPoints).toBe(opening.points - opening.discount + earned);
  expect(st.outstandingAmount).toBe("0.00");
  expect(st.invoices).toHaveLength(1);
  expect(st.invoices[0].kind).toBe("invoice");
  expect(st.invoices[0].number).toMatch(INVOICE_NUMBER);
  return st;
}

// -------------------------------------------------------------------- tests

describe("callback + webhook race on one charge (real confirm_booking_tx)", () => {
  it(`${ROUNDS} rounds of ${N} parallel callbacks and webhooks yield one payment, one confirmation, one loyalty award, one invoice`, async () => {
    for (let round = 0; round < ROUNDS; round++) {
      const opening = { points: 1000, discount: 500, totalAmount: 100000 };
      const f = await seedAwaitingPayment(db, {
        loyaltyPoints: opening.points,
        loyaltyDiscount: opening.discount,
        totalAmount: opening.totalAmount,
      });
      const seqBefore = await invoiceSeqDrawn(db);
      const eventKey = `paystack:evt-${f.reference}`;
      const gate = startBarrier(N);

      const settled = await Promise.allSettled(
        Array.from({ length: N }, (_, i) =>
          i % 2 === 0 ? callbackDelivery(f.reference, gate) : webhookDelivery(eventKey, f.reference, gate),
        ),
      );
      const failures = settled.filter((x): x is PromiseRejectedResult => x.status === "rejected");
      expect(failures.map((x) => String(x.reason)), `round ${round}: workers errored`).toEqual([]);
      const outcomes = settled.map((x) => (x as PromiseFulfilledResult<DeliveryOutcome>).value);

      expectIdempotentResults(outcomes, f);
      await expectSingleEffect(f, opening);

      // Webhook side: one event row, exactly one delivery inserted it, and it ended processed.
      const events = await db.query("SELECT processed FROM webhook_events WHERE event_key = $1", [eventKey]);
      expect(events.rows).toEqual([{ processed: true }]);
      const webhooks = outcomes.filter((o) => o.path === "webhook");
      expect(webhooks.filter((o) => o.wonEvent)).toHaveLength(1);

      // Only the single winner drew an invoice number: no gap, no wasted draw.
      expect(await invoiceSeqDrawn(db)).toBe(seqBefore + 1);
    }
  });

  it("a later retry of the same charge changes nothing and returns the same invoice", async () => {
    const f = await seedAwaitingPayment(db, { loyaltyPoints: 0 });
    const first = await confirmAsService(db, f.reference);
    const before = await readBookingState(db, f);
    const seq = await invoiceSeqDrawn(db);
    const retry = await confirmAsService(db, f.reference);

    expect(first).toMatchObject({ confirmed: true, already_confirmed: false });
    expect(retry).toMatchObject({ confirmed: true, already_confirmed: true, invoice_id: first.invoice_id });
    expect(await readBookingState(db, f)).toEqual(before);
    expect(await invoiceSeqDrawn(db)).toBe(seq);
  });

  it("the second racer blocks on the row lock until the first commits, then sees 'already confirmed'", async () => {
    const f = await seedAwaitingPayment(db);
    let release!: () => void;
    const hold = new Promise<void>((r) => (release = r));
    let firstDone!: (r: ConfirmResult) => void;
    const firstResult = new Promise<ConfirmResult>((r) => (firstDone = r));

    // A: confirms, then keeps its transaction open.
    const a = db.asServiceRole(async (s) => {
      const r = (await s.query("SELECT confirm_booking_tx($1) AS r", [f.reference])).rows[0].r as ConfirmResult;
      firstDone(r);
      await hold;
      return r;
    });
    await firstResult;

    // B: same charge from another connection; must wait for A's row lock.
    const b = confirmAsService(db, f.reference);
    await waitUntil(async () => {
      const w = await db.query(
        `SELECT count(*)::int AS n FROM pg_stat_activity
          WHERE datname = current_database() AND wait_event_type = 'Lock'
            AND query LIKE '%confirm_booking_tx%'`,
      );
      return w.rows[0].n >= 1;
    });
    // While A is uncommitted nothing is visible to other sessions.
    expect((await readBookingState(db, f)).bookingStatus).toBe("awaiting_payment");

    release();
    const [ra, rb] = await Promise.all([a, b]);
    expect(ra).toMatchObject({ confirmed: true, already_confirmed: false });
    expect(rb).toMatchObject({ confirmed: true, already_confirmed: true, invoice_id: ra.invoice_id });
    await expectSingleEffect(f, { points: 0, discount: 0, totalAmount: 100000 });
  });

  it("if the first racer rolls back, the waiting racer performs the one confirmation and award", async () => {
    const f = await seedAwaitingPayment(db);
    let release!: () => void;
    const hold = new Promise<void>((r) => (release = r));
    let firstDone!: () => void;
    const firstReady = new Promise<void>((r) => (firstDone = r));

    const a = db.asServiceRole(
      async (s) => {
        await s.query("SELECT confirm_booking_tx($1)", [f.reference]);
        firstDone();
        await hold;
      },
      { rollback: true },
    );
    await firstReady;
    const b = confirmAsService(db, f.reference);
    await waitUntil(async () => {
      const w = await db.query(
        `SELECT count(*)::int AS n FROM pg_stat_activity
          WHERE datname = current_database() AND wait_event_type = 'Lock'
            AND query LIKE '%confirm_booking_tx%'`,
      );
      return w.rows[0].n >= 1;
    });
    release();
    await a;
    const rb = await b;

    expect(rb).toMatchObject({ confirmed: true, already_confirmed: false });
    await expectSingleEffect(f, { points: 0, discount: 0, totalAmount: 100000 });
  });
});

describe("webhook event idempotency (webhook_events.event_key)", () => {
  it("parallel inserts of the same event_key: exactly one wins, the rest get unique_violation", async () => {
    for (let round = 0; round < 3; round++) {
      const key = `paystack:dup-${round}-${Date.now()}`;
      const gate = startBarrier(N);
      const attempts = await Promise.all(
        Array.from({ length: N }, () =>
          db.asServiceRole(async (s) => {
            await gate();
            return s.attempt(
              `INSERT INTO webhook_events (provider, event_key, event_type, reference)
               VALUES ('paystack', $1, 'charge.success', 'ref')`,
              [key],
            );
          }),
        ),
      );
      expect(attempts.filter((a) => a.ok)).toHaveLength(1);
      const losers = attempts.filter((a) => !a.ok);
      expect(losers).toHaveLength(N - 1);
      for (const l of losers) expect(l.code).toBe(UNIQUE_VIOLATION);
      const rows = await db.query("SELECT count(*)::int AS n FROM webhook_events WHERE event_key = $1", [key]);
      expect(rows.rows[0].n).toBe(1);
    }
  });

  it("the same event delivered concurrently many times has one effect, and later redeliveries are skipped", async () => {
    const opening = { points: 0, discount: 0, totalAmount: 100000 };
    const f = await seedAwaitingPayment(db);
    const eventKey = `paystack:evt-only-${f.reference}`;
    const gate = startBarrier(N);
    const outcomes = await Promise.all(Array.from({ length: N }, () => webhookDelivery(eventKey, f.reference, gate)));

    expect(outcomes.filter((o) => o.wonEvent)).toHaveLength(1);
    expectIdempotentResults(
      outcomes.filter((o) => o.result),
      f,
    );
    await expectSingleEffect(f, opening);

    // Redelivery after completion: recognised as a processed duplicate, no work.
    const late = await webhookDelivery(eventKey, f.reference, async () => undefined);
    expect(late).toEqual({ path: "webhook", wonEvent: false, skipped: true });
    await expectSingleEffect(f, opening);
  });
});

describe("unique indexes under concurrent inserts", () => {
  it("duplicate payments.reference inserts racing leave one row", async () => {
    const f = await seedAwaitingPayment(db);
    const reference = `DUP-${f.reference}`;
    const gate = startBarrier(N);
    const attempts = await Promise.all(
      Array.from({ length: N }, () =>
        db.asServiceRole(async (s) => {
          await gate();
          return s.attempt(
            `INSERT INTO payments (booking_id, provider, reference, amount_kobo) VALUES ($1, 'paystack', $2, 100)`,
            [f.bookingId, reference],
          );
        }),
      ),
    );
    expect(attempts.filter((a) => a.ok)).toHaveLength(1);
    for (const l of attempts.filter((a) => !a.ok)) expect(l.code).toBe(UNIQUE_VIOLATION);
    const rows = await db.query("SELECT count(*)::int AS n FROM payments WHERE reference = $1", [reference]);
    expect(rows.rows[0].n).toBe(1);
  });

  it("concurrent invoice creation for one booking leaves exactly one invoice", async () => {
    const f = await seedAwaitingPayment(db);
    const gate = startBarrier(N);
    const attempts = await Promise.all(
      Array.from({ length: N }, (_, i) =>
        db.asServiceRole(async (s) => {
          await gate();
          return s.attempt(
            `INSERT INTO invoices (booking_id, number, kind) VALUES ($1, $2, 'invoice')`,
            [f.bookingId, `MANUAL-${f.bookingId}-${i}`],
          );
        }),
      ),
    );
    expect(attempts.filter((a) => a.ok)).toHaveLength(1);
    for (const l of attempts.filter((a) => !a.ok)) expect(l.code).toBe(UNIQUE_VIOLATION);
    const rows = await db.query("SELECT count(*)::int AS n FROM invoices WHERE booking_id = $1", [f.bookingId]);
    expect(rows.rows[0].n).toBe(1);
  });

  it("different bookings confirmed in parallel each get one invoice with a unique number", async () => {
    const BOOKINGS = 6;
    const CALLS = 3; // 18 connections in flight, below the pool size of 20
    const fixtures = await Promise.all(Array.from({ length: BOOKINGS }, () => seedAwaitingPayment(db)));
    const seqBefore = await invoiceSeqDrawn(db);
    const gate = startBarrier(BOOKINGS * CALLS);

    const results = await Promise.all(
      fixtures.flatMap((f) => Array.from({ length: CALLS }, () => confirmAsService(db, f.reference, gate))),
    );

    // Control: every booking confirmed exactly once (the race is not vacuous).
    for (const f of fixtures) {
      const mine = results.filter((r) => r.booking_id === f.bookingId);
      expect(mine).toHaveLength(CALLS);
      expect(mine.filter((r) => !r.already_confirmed)).toHaveLength(1);
      await expectSingleEffect(f, { points: 0, discount: 0, totalAmount: 100000 });
    }

    const numbers = (
      await db.query("SELECT number FROM invoices WHERE booking_id = ANY($1::uuid[]) ORDER BY number", [
        fixtures.map((f) => f.bookingId),
      ])
    ).rows.map((r) => r.number as string);
    expect(numbers).toHaveLength(BOOKINGS);
    expect(new Set(numbers).size).toBe(BOOKINGS);
    for (const n of numbers) expect(n).toMatch(INVOICE_NUMBER);
    // Nothing rolled back, so the sequence values are gapless.
    const seqs = numbers.map((n) => Number(n.slice(-6)));
    expect(seqs[seqs.length - 1] - seqs[0]).toBe(BOOKINGS - 1);
    expect(await invoiceSeqDrawn(db)).toBe(seqBefore + BOOKINGS);
  });

  it("two payments for one deposit booking racing yield one confirmation, one award, one invoice", async () => {
    // total 100000 NGN = 10,000,000 kobo; due now 5,000,000. Two payments of 5,000,000 race.
    const f = await seedAwaitingPayment(db, { paymentKobo: 5_000_000, dueNowKobo: 5_000_000 });
    const secondRef = `PAY2-${f.reference}`;
    await insertPayment(db, f.bookingId, secondRef, 5_000_000);
    const gate = startBarrier(N);
    const results = await Promise.all(
      Array.from({ length: N }, (_, i) => confirmAsService(db, i % 2 === 0 ? f.reference : secondRef, gate)),
    );

    expect(results.every((r) => r.confirmed)).toBe(true);
    expect(results.filter((r) => !r.already_confirmed)).toHaveLength(1);
    const st = await readBookingState(db, f);
    expect(st.bookingStatus).toBe("confirmed");
    expect(st.paymentStatuses).toEqual(["success", "success"]);
    expect(st.confirmedHistoryRows).toBe(1);
    expect(st.earnedRows).toBe(1);
    expect(st.loyaltyPoints).toBe(2000);
    expect(st.invoices).toHaveLength(1);
    expect(st.outstandingAmount).toBe("0.00");
  });
});

describe("confirm_booking_tx privileges", () => {
  it("is executable by service_role only", async () => {
    const r = await db.query(
      `SELECT has_function_privilege('anon', 'confirm_booking_tx(text)', 'EXECUTE') AS anon,
              has_function_privilege('authenticated', 'confirm_booking_tx(text)', 'EXECUTE') AS authenticated,
              has_function_privilege('service_role', 'confirm_booking_tx(text)', 'EXECUTE') AS service_role`,
    );
    expect(r.rows[0]).toEqual({ anon: false, authenticated: false, service_role: true });
  });

  it("a customer or anon session calling it for their own charge is refused and nothing changes", async () => {
    const f = await seedAwaitingPayment(db);
    const asCustomer = await db.asUser(f.customerId, (s) => s.attempt("SELECT confirm_booking_tx($1)", [f.reference]));
    const asAnon = await db.asAnon((s) => s.attempt("SELECT confirm_booking_tx($1)", [f.reference]));
    for (const res of [asCustomer, asAnon]) {
      expect(res.ok).toBe(false);
      expect(res.code).toBe(INSUFFICIENT_PRIVILEGE);
    }
    const st = await readBookingState(db, f);
    expect(st.bookingStatus).toBe("awaiting_payment");
    expect(st.paymentStatuses).toEqual(["pending"]);
    expect(st.invoices).toHaveLength(0);
    expect(st.earnedRows).toBe(0);
    expect(st.loyaltyPoints).toBe(0);
  });

  it("a customer cannot write payments, webhook_events or invoices directly", async () => {
    const f = await seedAwaitingPayment(db);
    const attempts = await db.asUser(f.customerId, async (s) => [
      await s.attempt("UPDATE payments SET status = 'success' WHERE reference = $1", [f.reference]),
      await s.attempt(
        "INSERT INTO webhook_events (provider, event_key, event_type) VALUES ('paystack', $1, 'x')",
        [`cust-${f.reference}`],
      ),
      await s.attempt("INSERT INTO invoices (booking_id, number) VALUES ($1, $2)", [f.bookingId, `X-${f.reference}`]),
    ]);
    for (const a of attempts) {
      // Either refused outright, or RLS hid every row (UPDATE).
      if (a.ok) expect(a.rowCount).toBe(0);
      else expect(a.code).toBe(INSUFFICIENT_PRIVILEGE);
    }
    const st = await readBookingState(db, f);
    expect(st.paymentStatuses).toEqual(["pending"]);
    expect(st.invoices).toHaveLength(0);
  });
});

describe("controls: the SQL layer does not confirm what it must not", () => {
  it("a payment already flagged amount_mismatch is never confirmed, however many callers race", async () => {
    const f = await seedAwaitingPayment(db, { paymentStatus: "amount_mismatch" });
    const gate = startBarrier(N);
    const results = await Promise.all(Array.from({ length: N }, () => confirmAsService(db, f.reference, gate)));
    for (const r of results) expect(r).toMatchObject({ confirmed: false, code: "PAYMENT_NOT_CONFIRMABLE" });
    const st = await readBookingState(db, f);
    expect(st.bookingStatus).toBe("awaiting_payment");
    expect(st.paymentStatuses).toEqual(["amount_mismatch"]);
    expect(st.confirmedHistoryRows).toBe(0);
    expect(st.earnedRows).toBe(0);
    expect(st.loyaltyPoints).toBe(0);
    expect(st.invoices).toHaveLength(0);
  });

  it("a payment below the amount due now does not confirm the booking (DEPOSIT_NOT_REACHED)", async () => {
    const f = await seedAwaitingPayment(db, { paymentKobo: 4_000_000, dueNowKobo: 5_000_000 });
    const gate = startBarrier(N);
    const results = await Promise.all(Array.from({ length: N }, () => confirmAsService(db, f.reference, gate)));
    for (const r of results) expect(r).toMatchObject({ confirmed: false, code: "DEPOSIT_NOT_REACHED" });
    const st = await readBookingState(db, f);
    expect(st.bookingStatus).toBe("awaiting_payment");
    expect(st.confirmedHistoryRows).toBe(0);
    expect(st.earnedRows).toBe(0);
    expect(st.invoices).toHaveLength(0);
  });

  it("an unknown reference returns PAYMENT_NOT_FOUND and changes nothing", async () => {
    const r = await confirmAsService(db, `NO-SUCH-${Date.now()}`);
    expect(r).toMatchObject({ booking_id: null, confirmed: false, code: "PAYMENT_NOT_FOUND" });
  });
});
