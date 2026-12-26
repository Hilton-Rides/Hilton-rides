/**
 * Integration suite: book -> pay -> webhook confirm -> invoice (Paystack).
 * Task 24.1. Requirements: 16.4, 16.5, 17.7, 20.1
 *
 * Real code under test: createBooking (server-side quote), initializePayment,
 * PaymentService/PaystackProvider (real HMAC signature check, real request
 * bodies), the Paystack webhook route, handlePaymentWebhook,
 * processSuccessfulCharge and the booking status map.
 *
 * Boundaries replaced:
 *  - Paystack HTTP API: global `fetch` is stubbed (initialize + verify).
 *  - Supabase: an in-memory database with the create/transition/confirm RPCs
 *    emulated (./in-memory-db.ts). This is NOT Postgres; the SQL in
 *    012_confirm_booking_tx.sql is not exercised here. Run the same scenarios
 *    against a local Supabase to cover it.
 *  - Next.js request context, rate limiting.
 */
import { createHmac } from "node:crypto";
import { NextRequest } from "next/server";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { InMemoryDb } from "./in-memory-db";

const state = vi.hoisted(() => ({
  db: null as any,
  user: { id: "customer-1", email: "ada@example.com" } as { id: string; email: string } | null,
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn(async () =>
    state.db.client({
      auth: {
        getUser: async () => ({
          data: { user: state.user },
          error: state.user ? null : { message: "no session" },
        }),
      },
    }),
  ),
}));
vi.mock("@/lib/supabase/service", () => ({
  createServiceRoleClient: vi.fn(() => state.db.client()),
}));
vi.mock("next/headers", () => ({
  headers: vi.fn(async () => new Headers({ "x-forwarded-for": "127.0.0.1" })),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/utils/rate-limit", () => ({
  bookingRateLimit: { limit: vi.fn(async () => ({ success: true })) },
  getClientIdentifier: vi.fn(() => "test-client"),
}));

import { createBooking } from "@/lib/actions/bookings";
import { initializePayment } from "@/lib/actions/payments";
import { processSuccessfulCharge } from "@/lib/payments/process-charge";
import { POST as paystackWebhook } from "@/app/api/webhooks/paystack/route";

const SECRET = "sk_test_integration_secret";
const DAY = 24 * 60 * 60 * 1000;

// --- Paystack API stub -------------------------------------------------------
interface ProviderCalls {
  initBodies: { amount: number; email: string; reference: string }[];
  verifyRefs: string[];
}
let provider: ProviderCalls;
/** What Paystack's verify endpoint reports; `undefined` fields echo the init amount. */
let verifyReport: { amountKobo?: number; currency?: string; status?: string };

function stubPaystack() {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      const json = (body: unknown, status = 200) =>
        new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
      expect((init?.headers as Record<string, string>).Authorization).toBe(`Bearer ${SECRET}`);

      if (url.endsWith("/transaction/initialize")) {
        const body = JSON.parse(String(init?.body));
        provider.initBodies.push(body);
        return json({
          status: true,
          data: { authorization_url: `https://checkout.paystack.test/${body.reference}`, reference: body.reference },
        });
      }
      const m = url.match(/\/transaction\/verify\/(.+)$/);
      if (m) {
        const ref = decodeURIComponent(m[1]);
        provider.verifyRefs.push(ref);
        const sent = provider.initBodies.find((b) => b.reference === ref);
        return json({
          status: true,
          data: {
            id: 4242,
            status: verifyReport.status ?? "success",
            amount: verifyReport.amountKobo ?? sent?.amount,
            currency: verifyReport.currency ?? "NGN",
            gateway_response: "Successful",
          },
        });
      }
      return json({ status: false, message: "unexpected url" }, 404);
    }),
  );
}

// --- Helpers -----------------------------------------------------------------
const PRICING_RULE = {
  id: "rule-1", version: 1, scope: "global", vehicle_id: null, category_id: null, service_type: null,
  unit: "day", segment: "base", amount_kobo: 5_000_000, adjustment_percent: null, date_range: null,
  day_of_week: null, priority: 0, is_active: true,
};

function seed() {
  return new InMemoryDb({
    profiles: [{ id: "customer-1", email: "ada@example.com", full_name: "Ada Obi", loyalty_points: 0 }],
    vehicles: [{
      id: "vehicle-1", category_id: null, status: "available", is_available: true,
      chauffeur_available: true, self_drive_available: true,
    }],
    pricing_rules: [PRICING_RULE],
    system_settings: [],
  });
}

/** A timed window: pickup 10:00 UTC three days out, return 18:00 UTC five days out. */
function timedWindow() {
  const day = new Date(Date.now() + 3 * DAY);
  day.setUTCHours(10, 0, 0, 0);
  const back = new Date(day.getTime() + 2 * DAY + 8 * 60 * 60 * 1000);
  return { pickupAt: day, returnAt: back };
}

async function bookAndInitialize() {
  const booked = await createBooking({
    vehicleId: "vehicle-1",
    serviceType: "daily_rental",
    ...timedWindow(),
    pickupLocation: "Hilton Lagos",
    dropoffLocation: "Hilton Lagos",
    // A tampered client price must be ignored (12.2).
    ...({ totalAmount: 1, pricing: { totalKobo: 1 } } as object),
  });
  expect(booked.success, booked.error).toBe(true);

  const init = await initializePayment(booked.data!.bookingId, "paystack");
  expect(init.success, init.error).toBe(true);

  const bookingId = booked.data!.bookingId;
  const payment = state.db.rows("payments")[0];
  return { bookingId, reference: payment.reference as string, payment };
}

function chargeSuccessEvent(reference: string, amountKobo: number) {
  return JSON.stringify({
    event: "charge.success",
    data: { reference, amount: amountKobo, currency: "NGN", status: "success" },
  });
}

async function deliver(rawBody: string, secret = SECRET) {
  const signature = createHmac("sha512", secret).update(rawBody).digest("hex");
  return paystackWebhook(
    new NextRequest("http://localhost/api/webhooks/paystack", {
      method: "POST",
      headers: { "x-paystack-signature": signature, "content-type": "application/json" },
      body: rawBody,
    }),
  );
}

const db = () => state.db as InMemoryDb;
const confirmCalls = () => db().rpcLog.filter((c) => c.name === "confirm_booking_tx");

// --- Suite -------------------------------------------------------------------
const savedEnv = { ...process.env };

beforeAll(() => {
  process.env.PAYSTACK_SECRET_KEY = SECRET;
  process.env.NEXT_PUBLIC_SITE_URL = "http://localhost:3000";
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterAll(() => {
  process.env = savedEnv;
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

beforeEach(() => {
  state.db = seed();
  state.user = { id: "customer-1", email: "ada@example.com" };
  provider = { initBodies: [], verifyRefs: [] };
  verifyReport = {};
  stubPaystack();
});

describe("book -> pay -> webhook confirm -> invoice: Paystack happy path", () => {
  it("confirms the booking exactly once and issues one invoice and one loyalty award", async () => {
    const { bookingId, reference, payment } = await bookAndInitialize();

    // Booked on a timed window with a server-computed snapshot (ignores the client's 1 kobo).
    const snapshot = db().rows("booking_price_snapshots").find((s) => s.booking_id === bookingId)!;
    const totalKobo = snapshot.quote.totalKobo as number;
    expect(totalKobo).toBeGreaterThan(5_000_000);
    expect(snapshot.quote.baseKobo).toBe(snapshot.quote.billableDays * 5_000_000);

    // Initialised in integer kobo from the snapshot, never from the client.
    expect(provider.initBodies).toHaveLength(1);
    expect(provider.initBodies[0].amount).toBe(snapshot.quote.amountDueNowKobo);
    expect(Number.isInteger(provider.initBodies[0].amount)).toBe(true);
    expect(payment).toMatchObject({ provider: "paystack", status: "pending", amount_kobo: totalKobo, currency: "NGN" });
    expect(db().rows("bookings")[0].status).toBe("awaiting_payment");

    // Signed charge.success; provider verify returns the matching amount.
    const res = await deliver(chargeSuccessEvent(reference, totalKobo));
    expect(res.status).toBe(200);

    // 17.6: re-verified with the provider before any mutation.
    expect(provider.verifyRefs).toEqual([reference]);

    // 16.4: payment succeeded and booking confirmed together.
    const payments = db().rows("payments");
    expect(payments).toHaveLength(1);
    expect(payments.filter((p) => p.status === "success")).toHaveLength(1);
    const booking = db().rows("bookings")[0];
    expect(booking.status).toBe("confirmed");
    expect(
      db().rows("booking_status_history").filter((h) => h.booking_id === bookingId && h.to_status === "confirmed"),
    ).toHaveLength(1);

    // Loyalty awarded once (2% of the total in naira).
    const earned = db().rows("loyalty_transactions").filter((t) => t.transaction_type === "earned");
    expect(earned).toHaveLength(1);
    expect(earned[0].points_change).toBe(Math.floor((totalKobo / 100) * 0.02));
    expect(db().rows("profiles")[0].loyalty_points).toBe(earned[0].points_change);

    // 20.1: one invoice, INV-YYYY-NNNNNN, showing the amounts paid.
    const invoices = db().rows("invoices");
    expect(invoices).toHaveLength(1);
    expect(invoices[0].number).toMatch(/^INV-\d{4}-\d{6}$/);
    expect(invoices[0]).toMatchObject({ booking_id: bookingId, kind: "invoice" });
    expect(invoices[0].data).toMatchObject({
      booking_reference: booking.reference_number,
      total_kobo: totalKobo,
      amount_paid_kobo: totalKobo,
      balance_due_kobo: 0,
    });

    // Event recorded and marked processed.
    const events = db().rows("webhook_events");
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({ provider: "paystack", event_type: "charge.success", reference, processed: true });
  });

  it("replaying the same webhook changes nothing (idempotent)", async () => {
    const { reference, payment } = await bookAndInitialize();
    const body = chargeSuccessEvent(reference, Number(payment.amount_kobo));

    expect((await deliver(body)).status).toBe(200);
    const after = JSON.stringify({
      payments: db().rows("payments"),
      bookings: db().rows("bookings"),
      loyalty: db().rows("loyalty_transactions"),
      invoices: db().rows("invoices"),
      history: db().rows("booking_status_history"),
      profiles: db().rows("profiles"),
    });

    const replay = await deliver(body);
    expect(replay.status).toBe(200);

    // 17.5: duplicate key short-circuits before the provider and the RPC.
    expect(provider.verifyRefs).toHaveLength(1);
    expect(confirmCalls()).toHaveLength(1);
    expect(db().rows("webhook_events")).toHaveLength(1);
    expect(
      JSON.stringify({
        payments: db().rows("payments"),
        bookings: db().rows("bookings"),
        loyalty: db().rows("loyalty_transactions"),
        invoices: db().rows("invoices"),
        history: db().rows("booking_status_history"),
        profiles: db().rows("profiles"),
      }),
    ).toBe(after);
  });

  it("is still idempotent when the same charge is re-processed past the event dedupe", async () => {
    const { reference, payment } = await bookAndInitialize();
    expect((await deliver(chargeSuccessEvent(reference, Number(payment.amount_kobo)))).status).toBe(200);

    // A late payment callback (or reconciliation) on the already-confirmed charge.
    const again = await processSuccessfulCharge(reference);
    expect(again).toMatchObject({ status: "confirmed", alreadyConfirmed: true });

    expect(confirmCalls()).toHaveLength(2); // the RPC ran twice ...
    expect(db().rows("payments").filter((p) => p.status === "success")).toHaveLength(1);
    expect(db().rows("loyalty_transactions")).toHaveLength(1);
    expect(db().rows("invoices")).toHaveLength(1);
    expect(
      db().rows("booking_status_history").filter((h) => h.to_status === "confirmed"),
    ).toHaveLength(1);
    expect(again.status === "confirmed" && again.invoiceId).toBe(db().rows("invoices")[0].id);
  });

  it("callback and webhook racing on one charge give one confirmation, award and invoice (17.7)", async () => {
    const { reference, payment } = await bookAndInitialize();

    const [hook, callback] = await Promise.all([
      deliver(chargeSuccessEvent(reference, Number(payment.amount_kobo))),
      processSuccessfulCharge(reference),
    ]);

    expect(hook.status).toBe(200);
    expect(callback.status).toBe("confirmed");
    expect(db().rows("payments").filter((p) => p.status === "success")).toHaveLength(1);
    expect(db().rows("bookings")[0].status).toBe("confirmed");
    expect(db().rows("booking_status_history").filter((h) => h.to_status === "confirmed")).toHaveLength(1);
    expect(db().rows("loyalty_transactions").filter((t) => t.transaction_type === "earned")).toHaveLength(1);
    expect(db().rows("invoices")).toHaveLength(1);
  });

  it("rejects an unsigned or wrongly signed webhook with 401 and no data change", async () => {
    const { reference, payment } = await bookAndInitialize();
    const body = chargeSuccessEvent(reference, Number(payment.amount_kobo));

    const forged = await deliver(body, "not-the-secret");
    expect(forged.status).toBe(401);
    const missing = await paystackWebhook(
      new NextRequest("http://localhost/api/webhooks/paystack", { method: "POST", body }),
    );
    expect(missing.status).toBe(401);

    expect(db().rows("webhook_events")).toHaveLength(0);
    expect(db().rows("payments")[0].status).toBe("pending");
    expect(db().rows("bookings")[0].status).toBe("awaiting_payment");
    expect(provider.verifyRefs).toHaveLength(0);
  });
});

describe("book -> pay -> webhook: amount-mismatch path", () => {
  const cases = [
    { name: "a different amount", report: (k: number) => ({ amountKobo: k - 100_000 }), verifiedKobo: (k: number) => k - 100_000, currency: "NGN" },
    { name: "a different currency", report: (k: number) => ({ amountKobo: k, currency: "USD" }), verifiedKobo: (k: number) => k, currency: "USD" },
  ];

  it.each(cases)(
    "flags $name, leaves the booking unconfirmed, issues no invoice and still returns 200",
    async ({ report, verifiedKobo, currency }) => {
      const { bookingId, reference, payment } = await bookAndInitialize();
      const expectedKobo = Number(payment.amount_kobo);
      verifyReport = report(expectedKobo);

      const res = await deliver(chargeSuccessEvent(reference, expectedKobo));

      // 17.8 / design: 200 so the provider stops retrying; retrying cannot change the outcome.
      expect(res.status).toBe(200);
      expect(provider.verifyRefs).toEqual([reference]);

      // 16.5: Amount_Mismatch recorded with the evidence for finance.
      const payments = db().rows("payments");
      expect(payments).toHaveLength(1);
      expect(payments[0].status).toBe("amount_mismatch");
      expect(payments[0].provider_payload).toMatchObject({
        expected_amount_kobo: expectedKobo,
        verified_amount_kobo: verifiedKobo(expectedKobo),
        verified_currency: currency,
        expected_currency: "NGN",
      });

      // Booking is NOT confirmed; no side effects.
      const booking = db().rows("bookings").find((b) => b.id === bookingId)!;
      expect(booking.status).toBe("awaiting_payment");
      expect(db().rows("booking_status_history").some((h) => h.to_status === "confirmed")).toBe(false);
      expect(confirmCalls()).toHaveLength(0);
      expect(db().rows("invoices")).toHaveLength(0);
      expect(db().rows("loyalty_transactions")).toHaveLength(0);
      expect(db().rows("profiles")[0].loyalty_points).toBe(0);

      // The event is complete (not left for retry).
      expect(db().rows("webhook_events")).toMatchObject([{ reference, processed: true }]);
    },
  );

  it("replaying a mismatched event stays flagged: 200, no re-verification, no confirmation", async () => {
    const { reference, payment } = await bookAndInitialize();
    const expectedKobo = Number(payment.amount_kobo);
    verifyReport = { amountKobo: expectedKobo - 100_000 };
    const body = chargeSuccessEvent(reference, expectedKobo);

    expect((await deliver(body)).status).toBe(200);

    // Even if the provider later reports the right amount, the flagged payment is
    // held for finance review and a replay must not flip it.
    verifyReport = {};
    const replay = await deliver(body);
    expect(replay.status).toBe(200);

    expect(provider.verifyRefs).toHaveLength(1);
    expect(db().rows("payments").map((p) => p.status)).toEqual(["amount_mismatch"]);
    expect(db().rows("bookings")[0].status).toBe("awaiting_payment");
    expect(db().rows("invoices")).toHaveLength(0);
    expect(db().rows("loyalty_transactions")).toHaveLength(0);
    expect(confirmCalls()).toHaveLength(0);
  });

  it("does not let a fresh event for a flagged payment confirm the booking", async () => {
    const { reference, payment } = await bookAndInitialize();
    const expectedKobo = Number(payment.amount_kobo);
    verifyReport = { amountKobo: expectedKobo - 100_000 };
    expect((await deliver(chargeSuccessEvent(reference, expectedKobo))).status).toBe(200);

    // A different event key for the same reference (e.g. reconciliation or callback).
    verifyReport = {};
    const outcome = await processSuccessfulCharge(reference);

    expect(outcome).toEqual({ status: "ignored", paymentStatus: "amount_mismatch" });
    expect(db().rows("bookings")[0].status).toBe("awaiting_payment");
    expect(db().rows("invoices")).toHaveLength(0);
  });
});
