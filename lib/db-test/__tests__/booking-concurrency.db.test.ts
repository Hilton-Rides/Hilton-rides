/**
 * Task 15.6: concurrent overlapping creations commit at most one, and a failed
 * create_booking_tx leaves no partial booking. Runs the real migrations and the
 * real create_booking_tx function against a real PostgreSQL cluster, from many
 * separate connections at once.
 *
 * **Validates: Requirements 8.1, 8.2, 8.4, 8.5**
 *
 * Every race has a control (disjoint windows, other vehicles, expired holds)
 * proving the constraint is not rejecting everything, and every negative test
 * compares row counts read through the superuser connection before and after.
 */
import fc from "fast-check";
import type { Pool } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createBooking, createUser, createVehicle, startTestDb, stopTestDb, type TestDb } from "../index";
import {
  BUFFER_MIN,
  at,
  createOnce,
  globalCounts,
  isCommitted,
  makeQuote,
  occupiedOverlap,
  overlappingPairs,
  raceCreate,
  vehicleCounts,
  type CreateOutcome,
  type CreateRequest,
  type ExtraInput,
} from "./helpers/booking-helpers";

const BASE = "2031-03-10T08:00:00.000Z";
const MIN = 60_000;
const GOOD_EXTRAS: ExtraInput[] = [
  { extraType: "gps", quantity: 1, priceKobo: 500_000 },
  { extraType: "wifi", quantity: 2, priceKobo: 300_000 },
];

let db: TestDb;
let racePool: Pool;
let customers: string[];

const customer = (i = 0) => customers[i % customers.length];

function req(vehicleId: string, pickupAt: string, returnAt: string, extra: Partial<CreateRequest> = {}, i = 0): CreateRequest {
  return {
    customerId: customer(i),
    vehicleId,
    pickupAt,
    returnAt,
    quote: makeQuote({ extrasKobo: 800_000 }),
    extras: GOOD_EXTRAS,
    ...extra,
  };
}

const committed = (os: CreateOutcome[]) => os.filter(isCommitted);
const conflicts = (os: CreateOutcome[]) => os.filter((o) => o.result?.ok === false && o.result.code === "VEHICLE_UNAVAILABLE");

/** Asserts the DB holds exactly the winner's rows for one vehicle: one of each child record. */
async function expectSingleWinner(vehicleId: string, outcomes: CreateOutcome[]) {
  const wins = committed(outcomes);
  expect(wins, JSON.stringify(outcomes)).toHaveLength(1);
  expect(conflicts(outcomes)).toHaveLength(outcomes.length - 1);
  expect(outcomes.filter((o) => o.error)).toHaveLength(0);

  const counts = await vehicleCounts(db, vehicleId);
  expect(counts).toEqual({ bookings: 1, extras: GOOD_EXTRAS.length, history: 1, snapshots: 1, reservations: 0 });

  const row = await db.query(
    `SELECT b.id, b.status, b.reference_number, b.hold_expires_at, s.quote, h.to_status, h.from_status
       FROM bookings b
       JOIN booking_price_snapshots s ON s.booking_id = b.id
       JOIN booking_status_history h ON h.booking_id = b.id
      WHERE b.vehicle_id = $1`,
    [vehicleId],
  );
  expect(row.rows).toHaveLength(1);
  expect(row.rows[0].id).toBe(wins[0].result!.booking_id);
  expect(row.rows[0].reference_number).toBe(wins[0].result!.reference_number);
  expect(row.rows[0].status).toBe("pending");
  expect(row.rows[0].to_status).toBe("pending");
  expect(row.rows[0].from_status).toBeNull();
  expect(row.rows[0].hold_expires_at).not.toBeNull();
  expect(row.rows[0].quote.totalKobo).toBe(5_800_000);
  expect(await overlappingPairs(db, vehicleId)).toBe(0);
}

beforeAll(async () => {
  db = await startTestDb();
  await db.applyMigrations();
  customers = [];
  for (let i = 0; i < 4; i++) customers.push((await createUser(db, { fullName: `Customer ${i}` })).id);
  racePool = db.newPool(40);
});

afterAll(async () => {
  try {
    if (db) {
      // Global invariant after everything in this file ran: no two blocking bookings overlap.
      expect(await overlappingPairs(db)).toBe(0);
    }
  } finally {
    await stopTestDb(db);
  }
});

// ------------------------------------------------------------- 1. the race

describe("concurrent overlapping creations on one vehicle commit exactly one", () => {
  it("identical windows, 12 parallel connections, 3 rounds", async () => {
    for (let round = 0; round < 3; round++) {
      const v = await createVehicle(db);
      const outcomes = await raceCreate(
        racePool,
        Array.from({ length: 12 }, (_, i) => req(v, at(BASE, 0), at(BASE, 8 * 60), {}, i)),
      );
      await expectSingleWinner(v, outcomes);
    }
  });

  it("identical, partially overlapping, containing and contained windows together", async () => {
    const v = await createVehicle(db);
    // Every window contains 14:00 UTC (BASE + 360min), so all occupied windows overlap pairwise.
    const windows: [number, number][] = [
      [0, 480], // identical x4
      [0, 480],
      [0, 480],
      [0, 480],
      [180, 600], // partial, starts later
      [-120, 420], // partial, starts earlier
      [240, 300], // contained
      [300, 420], // contained
      [-300, 1200], // containing
      [350, 361], // tiny, contained
      [-240, 361], // ends just past the common point
      [359, 900], // starts just before the common point
    ];
    const outcomes = await raceCreate(
      racePool,
      windows.map(([p, r], i) => req(v, at(BASE, p), at(BASE, r), {}, i)),
    );
    await expectSingleWinner(v, outcomes);
  });

  it("keeps the winner's row uncommitted for a moment so losers block on the constraint", async () => {
    for (let round = 0; round < 2; round++) {
      const v = await createVehicle(db);
      const t0 = Date.now();
      const outcomes = await raceCreate(
        racePool,
        Array.from({ length: 10 }, (_, i) => req(v, at(BASE, 0), at(BASE, 480), {}, i)),
        { commitDelayMs: (i) => 40 + (i % 3) * 30 },
      );
      expect(Date.now() - t0).toBeGreaterThanOrEqual(40);
      await expectSingleWinner(v, outcomes);
    }
  });

  it("buffer rule: windows whose rentals do not overlap but whose buffers do, still commit one", async () => {
    // A returns at +480; B picks up 119 minutes later: occupied windows overlap by 1 minute.
    const v = await createVehicle(db);
    const outcomes = await raceCreate(racePool, [
      req(v, at(BASE, 0), at(BASE, 480), {}, 0),
      req(v, at(BASE, 480 + 2 * BUFFER_MIN - 1), at(BASE, 480 + 2 * BUFFER_MIN + 300), {}, 1),
    ]);
    await expectSingleWinner(v, outcomes);
  });

  it("property: random windows sharing a common instant always yield exactly one winner", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(fc.tuple(fc.integer({ min: 0, max: 300 }), fc.integer({ min: 1, max: 300 })), { minLength: 6, maxLength: 14 }),
        async (offsets) => {
          const v = await createVehicle(db);
          const outcomes = await raceCreate(
            racePool,
            offsets.map(([before, after], i) => req(v, at(BASE, 360 - before), at(BASE, 360 + after), {}, i)),
            { commitDelayMs: (i) => (i % 2) * 15 },
          );
          await expectSingleWinner(v, outcomes);
        },
      ),
      { numRuns: 8 },
    );
  });

  it("property: arbitrary windows on one vehicle: winners never overlap and each loser overlaps a winner", async () => {
    const win = fc.tuple(fc.integer({ min: 0, max: 48 }), fc.integer({ min: 1, max: 12 }));
    await fc.assert(
      fc.asyncProperty(fc.array(win, { minLength: 6, maxLength: 14 }), async (specs) => {
        const v = await createVehicle(db);
        // Pickups on a 30-minute grid over ~24h, durations 30..360 minutes.
        const windows = specs.map(([slot, dur]) => ({
          pickup: Date.parse(BASE) + slot * 30 * MIN,
          ret: Date.parse(BASE) + (slot + dur) * 30 * MIN,
        }));
        const outcomes = await raceCreate(
          racePool,
          windows.map((w, i) => req(v, new Date(w.pickup).toISOString(), new Date(w.ret).toISOString(), {}, i)),
          { commitDelayMs: (i) => (i % 3) * 10 },
        );

        expect(outcomes.filter((o) => o.error), JSON.stringify(outcomes)).toHaveLength(0);
        const winners = windows.filter((_, i) => isCommitted(outcomes[i]));
        const losers = windows.filter((_, i) => !isCommitted(outcomes[i]));
        // Something must commit (nothing else is on this vehicle).
        expect(winners.length).toBeGreaterThanOrEqual(1);
        // Losers failed for the expected reason only.
        for (const o of outcomes.filter((o) => !isCommitted(o))) {
          expect(o.result).toMatchObject({ ok: false, code: "VEHICLE_UNAVAILABLE" });
        }
        // Winners are pairwise disjoint; every loser collides with some winner (it was refused for cause).
        for (let a = 0; a < winners.length; a++) {
          for (let b = a + 1; b < winners.length; b++) expect(occupiedOverlap(winners[a], winners[b])).toBe(false);
        }
        for (const l of losers) expect(winners.some((w) => occupiedOverlap(l, w))).toBe(true);

        // DB state is exactly the winners' rows.
        const counts = await vehicleCounts(db, v);
        expect(counts).toEqual({
          bookings: winners.length,
          extras: winners.length * GOOD_EXTRAS.length,
          history: winners.length,
          snapshots: winners.length,
          reservations: 0,
        });
        expect(await overlappingPairs(db, v)).toBe(0);
      }),
      { numRuns: 10 },
    );
  });
});

// -------------------------------------------------------- 2. control cases

describe("controls: non-conflicting requests all commit", () => {
  it("disjoint windows exactly at the buffer edge (120 minutes between rentals) all commit in parallel", async () => {
    const v = await createVehicle(db);
    const len = 240;
    const step = len + 2 * BUFFER_MIN; // next pickup = previous return + 2 * buffer: occupied windows touch, half-open
    const outcomes = await raceCreate(
      racePool,
      Array.from({ length: 10 }, (_, i) => req(v, at(BASE, i * step), at(BASE, i * step + len), {}, i)),
    );
    expect(outcomes.map((o) => o.result ?? o.error)).toEqual(Array(10).fill(expect.objectContaining({ ok: true })));
    const counts = await vehicleCounts(db, v);
    expect(counts).toMatchObject({ bookings: 10, extras: 20, history: 10, snapshots: 10 });
    expect(await overlappingPairs(db, v)).toBe(0);
  });

  it("one minute short of the buffer edge is refused, exactly at the edge is accepted", async () => {
    const v = await createVehicle(db);
    const first = await createOnce(db, req(v, at(BASE, 0), at(BASE, 240)));
    expect(first.result?.ok).toBe(true);
    const tooClose = await createOnce(db, req(v, at(BASE, 240 + 2 * BUFFER_MIN - 1), at(BASE, 700)));
    expect(tooClose.result).toMatchObject({ ok: false, code: "VEHICLE_UNAVAILABLE" });
    const onEdge = await createOnce(db, req(v, at(BASE, 240 + 2 * BUFFER_MIN), at(BASE, 700)));
    expect(onEdge.result?.ok).toBe(true);
    // Also on the earlier side.
    const beforeEdge = await createOnce(db, req(v, at(BASE, -300), at(BASE, -2 * BUFFER_MIN)));
    expect(beforeEdge.result?.ok).toBe(true);
    const beforeTooClose = await createOnce(db, req(v, at(BASE, -300), at(BASE, -2 * BUFFER_MIN + 1)));
    expect(beforeTooClose.result).toMatchObject({ ok: false, code: "VEHICLE_UNAVAILABLE" });
  });

  it("identical windows on different vehicles all commit", async () => {
    const vehicles = await Promise.all(Array.from({ length: 12 }, () => createVehicle(db)));
    const outcomes = await raceCreate(
      racePool,
      vehicles.map((v, i) => req(v, at(BASE, 0), at(BASE, 480), {}, i)),
    );
    expect(committed(outcomes)).toHaveLength(12);
    for (const v of vehicles) {
      expect(await vehicleCounts(db, v)).toMatchObject({ bookings: 1, extras: 2, history: 1, snapshots: 1 });
    }
  });

  it("two vehicles, two overlapping requests each: exactly one winner per vehicle", async () => {
    const [v1, v2] = [await createVehicle(db), await createVehicle(db)];
    const outcomes = await raceCreate(racePool, [
      req(v1, at(BASE, 0), at(BASE, 480), {}, 0),
      req(v2, at(BASE, 0), at(BASE, 480), {}, 1),
      req(v1, at(BASE, 60), at(BASE, 300), {}, 2),
      req(v2, at(BASE, 60), at(BASE, 300), {}, 3),
      req(v1, at(BASE, 400), at(BASE, 900), {}, 0),
      req(v2, at(BASE, 400), at(BASE, 900), {}, 1),
    ]);
    await expectSingleWinner(v1, [outcomes[0], outcomes[2], outcomes[4]]);
    await expectSingleWinner(v2, [outcomes[1], outcomes[3], outcomes[5]]);
  });
});

describe("holds and statuses that do not block", () => {
  it("cancelled, completed, refunded and no_show bookings do not block; blocking statuses do", async () => {
    const nonBlocking = ["cancelled", "completed", "refunded", "no_show"];
    for (const status of nonBlocking) {
      const v = await createVehicle(db);
      await createBooking(db, {
        customerId: customer(),
        vehicleId: v,
        status,
        pickupAt: at(BASE, 0),
        returnAt: at(BASE, 480),
      });
      const o = await createOnce(db, req(v, at(BASE, 0), at(BASE, 480)));
      expect(o.result?.ok, `status ${status}`).toBe(true);
    }
    for (const status of ["pending", "awaiting_payment", "confirmed", "assigned", "active", "in_progress"]) {
      const v = await createVehicle(db);
      await createBooking(db, {
        customerId: customer(),
        vehicleId: v,
        status,
        pickupAt: at(BASE, 0),
        returnAt: at(BASE, 480),
      });
      await db.query("UPDATE bookings SET hold_expires_at = now() + interval '20 minutes' WHERE vehicle_id = $1", [v]);
      const o = await createOnce(db, req(v, at(BASE, 0), at(BASE, 480)));
      expect(o.result, `status ${status}`).toMatchObject({ ok: false, code: "VEHICLE_UNAVAILABLE" });
      expect((await vehicleCounts(db, v)).bookings).toBe(1);
    }
  });

  it("an unexpired Pending hold blocks; an expired one is cancelled (hold_expired) and does not", async () => {
    const live = await createVehicle(db);
    const first = await createOnce(db, req(live, at(BASE, 0), at(BASE, 480)));
    expect(first.result?.ok).toBe(true);
    const blocked = await createOnce(db, req(live, at(BASE, 60), at(BASE, 300)));
    expect(blocked.result).toMatchObject({ ok: false, code: "VEHICLE_UNAVAILABLE" });

    // Let the hold expire (as the superuser, simulating the passage of time).
    await db.query("UPDATE bookings SET hold_expires_at = now() - interval '1 minute' WHERE id = $1", [first.result!.booking_id]);
    const second = await createOnce(db, req(live, at(BASE, 60), at(BASE, 300)));
    expect(second.result?.ok).toBe(true);

    const rows = await db.query("SELECT id, status, cancellation_reason FROM bookings WHERE vehicle_id = $1 ORDER BY created_at", [live]);
    expect(rows.rows.map((r) => [r.status, r.cancellation_reason])).toEqual([
      ["cancelled", "hold_expired"],
      ["pending", null],
    ]);
    const hist = await db.query(
      "SELECT from_status, to_status, reason FROM booking_status_history WHERE booking_id = $1 ORDER BY created_at",
      [first.result!.booking_id],
    );
    expect(hist.rows).toEqual([
      { from_status: null, to_status: "pending", reason: "Booking created" },
      { from_status: "pending", to_status: "cancelled", reason: "hold_expired" },
    ]);
  });

  it("racing against an expired hold: one winner, and the stale hold is cancelled exactly once", async () => {
    const v = await createVehicle(db);
    const stale = await createBooking(db, {
      customerId: customer(),
      vehicleId: v,
      status: "pending",
      pickupAt: at(BASE, 0),
      returnAt: at(BASE, 480),
    });
    await db.query("UPDATE bookings SET hold_expires_at = now() - interval '5 minutes' WHERE id = $1", [stale]);
    const outcomes = await raceCreate(
      racePool,
      Array.from({ length: 10 }, (_, i) => req(v, at(BASE, 60), at(BASE, 420), {}, i)),
      { commitDelayMs: 30 },
    );
    expect(committed(outcomes)).toHaveLength(1);
    expect(conflicts(outcomes)).toHaveLength(9);
    const hist = await db.query(
      "SELECT count(*)::int AS n FROM booking_status_history WHERE booking_id = $1 AND reason = 'hold_expired'",
      [stale],
    );
    expect(hist.rows[0].n).toBe(1);
    const staleRow = await db.query("SELECT status, cancellation_reason FROM bookings WHERE id = $1", [stale]);
    expect(staleRow.rows[0]).toEqual({ status: "cancelled", cancellation_reason: "hold_expired" });
    expect(await overlappingPairs(db, v)).toBe(0);
  });

  it("a maintenance block refuses the booking with VEHICLE_BLOCKED and writes nothing", async () => {
    const v = await createVehicle(db);
    await db.query(
      `INSERT INTO maintenance_records (vehicle_id, start_date, end_date, maintenance_type, status)
       VALUES ($1, '2031-03-10', '2031-03-10', 'service', 'scheduled')`,
      [v],
    );
    const before = await globalCounts(db);
    const o = await createOnce(db, req(v, at(BASE, 0), at(BASE, 240)));
    expect(o.result).toMatchObject({ ok: false, code: "VEHICLE_BLOCKED" });
    expect(await globalCounts(db)).toEqual(before);
  });
});

// ------------------------------------------------------------ 3. atomicity

describe("a failed create_booking_tx leaves no partial booking", () => {
  /** Runs one request that is expected to fail and asserts nothing at all changed. */
  async function expectNoTrace(r: CreateRequest, expected: { sqlstate?: string | string[]; code?: string }) {
    const before = await globalCounts(db);
    const o = await createOnce(db, r);
    if (expected.sqlstate) {
      expect(o.error?.code, JSON.stringify(o)).toBeOneOf([expected.sqlstate].flat());
    } else {
      expect(o.result).toMatchObject({ ok: false, code: expected.code });
    }
    expect(await globalCounts(db)).toEqual(before);
    return o;
  }

  it("an invalid extra type after the booking row was inserted rolls everything back (23514)", async () => {
    const v = await createVehicle(db);
    await expectNoTrace(
      req(v, at(BASE, 0), at(BASE, 240), {
        // The first extra is valid and inserted before the second one fails.
        extras: [
          { extraType: "gps", quantity: 1, priceKobo: 500_000 },
          { extraType: "jetpack", quantity: 1, priceKobo: 100 },
        ],
      }),
      { sqlstate: "23514" },
    );
    // The window is still free: a valid request now commits.
    const retry = await createOnce(db, req(v, at(BASE, 0), at(BASE, 240)));
    expect(retry.result?.ok).toBe(true);
  });

  it("extra with zero quantity or negative price rolls everything back (23514)", async () => {
    const v = await createVehicle(db);
    await expectNoTrace(
      req(v, at(BASE, 0), at(BASE, 240), { extras: [{ extraType: "gps", quantity: 0, priceKobo: 100 }] }),
      { sqlstate: "23514" },
    );
    await expectNoTrace(
      req(v, at(BASE, 0), at(BASE, 240), { extras: [{ extraType: "gps", quantity: 1, priceKobo: -100 }] }),
      { sqlstate: "23514" },
    );
  });

  it("nonexistent vehicle or customer is a foreign-key error with no rows written (23503)", async () => {
    const v = await createVehicle(db);
    const ghost = "00000000-0000-4000-8000-00000000dead";
    await expectNoTrace(req(ghost, at(BASE, 0), at(BASE, 240)), { sqlstate: "23503" });
    await expectNoTrace(req(v, at(BASE, 0), at(BASE, 240), { customerId: ghost }), { sqlstate: "23503" });
  });

  it("a malformed quote or extras payload is rejected before any write (22023)", async () => {
    const v = await createVehicle(db);
    await expectNoTrace(req(v, at(BASE, 0), at(BASE, 240), { quote: { baseKobo: 100 } }), { sqlstate: "22023" });
    await expectNoTrace(
      req(v, at(BASE, 0), at(BASE, 240), { quote: makeQuote({ totalKobo: 1000, baseKobo: 1000, dueKobo: 2000 }) }),
      { sqlstate: "22023" },
    );
    await expectNoTrace(req(v, at(BASE, 0), at(BASE, 240), { extras: { not: "an array" } }), { sqlstate: "22023" });
  });

  it("a window whose return is not after pickup is rejected by the database and writes nothing (22000 or 23514)", async () => {
    const v = await createVehicle(db);
    // 22000: the generated occupied range is invalid; 23514: bookings_window_check. Either way the call aborts.
    await expectNoTrace(req(v, at(BASE, 240), at(BASE, 0)), { sqlstate: ["22000", "23514"] });
    await expectNoTrace(req(v, at(BASE, 0), at(BASE, 0)), { sqlstate: ["22000", "23514"] });
  });

  it("a conflicting request (exclusion violation) leaves no extras, snapshot, history or reservation", async () => {
    const v = await createVehicle(db);
    expect((await createOnce(db, req(v, at(BASE, 0), at(BASE, 240)))).result?.ok).toBe(true);
    await expectNoTrace(req(v, at(BASE, 60), at(BASE, 200)), { code: "VEHICLE_UNAVAILABLE" });
  });

  describe("discount code reservation fails after the booking, extras, snapshot and history were written", () => {
    async function seedCode(o: { isActive?: boolean; totalLimit?: number | null; perCustomerLimit?: number | null; validTo?: string | null; usedCount?: number } = {}) {
      const code = `T${Math.random().toString(36).slice(2, 10).toUpperCase()}`;
      const r = await db.query(
        `INSERT INTO discount_codes (code, type, value, is_active, total_limit, per_customer_limit, valid_to, used_count)
         VALUES ($1, 'percentage', 10, $2, $3, $4, $5, $6) RETURNING id`,
        [code, o.isActive ?? true, o.totalLimit ?? null, o.perCustomerLimit ?? null, o.validTo ?? null, o.usedCount ?? 0],
      );
      return r.rows[0].id as string;
    }

    it("inactive, expired and exhausted codes: CODE_NO_LONGER_AVAILABLE, nothing persists", async () => {
      const v = await createVehicle(db);
      const inactive = await seedCode({ isActive: false });
      const expired = await seedCode({ validTo: "2000-01-01T00:00:00Z", });
      // valid_from must be earlier than valid_to; an expired code only needs valid_to in the past.
      const exhausted = await seedCode({ totalLimit: 1, usedCount: 1 });
      for (const id of [inactive, expired, exhausted]) {
        await expectNoTrace(
          req(v, at(BASE, 0), at(BASE, 240), { quote: makeQuote({ extrasKobo: 800_000, discountCodeId: id }) }),
          { code: "CODE_NO_LONGER_AVAILABLE" },
        );
      }
    });

    it("per-customer limit reached: CODE_CUSTOMER_LIMIT, nothing persists", async () => {
      const [v1, v2] = [await createVehicle(db), await createVehicle(db)];
      const codeId = await seedCode({ perCustomerLimit: 1 });
      const q = makeQuote({ extrasKobo: 800_000, discountCodeId: codeId });
      const ok = await createOnce(db, req(v1, at(BASE, 0), at(BASE, 240), { quote: q }));
      expect(ok.result?.ok).toBe(true);
      expect((await vehicleCounts(db, v1)).reservations).toBe(1);
      await expectNoTrace(req(v2, at(BASE, 0), at(BASE, 240), { quote: q }), { code: "CODE_CUSTOMER_LIMIT" });
    });

    it("total_limit=1 raced by 10 customers on different vehicles: exactly one reservation, used_count=1, losers leave nothing", async () => {
      const vehicles = await Promise.all(Array.from({ length: 10 }, () => createVehicle(db)));
      const codeId = await seedCode({ totalLimit: 1 });
      const q = makeQuote({ extrasKobo: 800_000, discountCodeId: codeId });
      const before = await globalCounts(db);
      const outcomes = await raceCreate(
        racePool,
        vehicles.map((v, i) => req(v, at(BASE, 0), at(BASE, 240), { quote: q }, i)),
        { commitDelayMs: 20 },
      );
      expect(committed(outcomes)).toHaveLength(1);
      const losers = outcomes.filter((o) => !isCommitted(o));
      expect(losers).toHaveLength(9);
      for (const l of losers) expect(l.result, JSON.stringify(l)).toMatchObject({ ok: false, code: "CODE_NO_LONGER_AVAILABLE" });

      const after = await globalCounts(db);
      expect(after.bookings - before.bookings).toBe(1);
      expect(after.booking_extras - before.booking_extras).toBe(2);
      expect(after.booking_status_history - before.booking_status_history).toBe(1);
      expect(after.booking_price_snapshots - before.booking_price_snapshots).toBe(1);
      expect(after.discount_code_reservations - before.discount_code_reservations).toBe(1);
      expect(after.discount_used_count - before.discount_used_count).toBe(1);
      const code = await db.query("SELECT used_count FROM discount_codes WHERE id = $1", [codeId]);
      expect(code.rows[0].used_count).toBe(1);
    });
  });

  it("the caller's transaction rolling back after a successful call removes everything and frees the window", async () => {
    const v = await createVehicle(db);
    const before = await globalCounts(db);
    await db.asServiceRole(
      async (s) => {
        const r = await s.query(
          `SELECT create_booking_tx($1::uuid, $2::uuid, 'self_drive', $3::timestamptz, $4::timestamptz, $5::jsonb, $6::jsonb) AS r`,
          [customer(), v, at(BASE, 0), at(BASE, 240), JSON.stringify(makeQuote({ extrasKobo: 800_000 })), JSON.stringify(GOOD_EXTRAS)],
        );
        expect(r.rows[0].r.ok).toBe(true);
        // Visible inside the transaction...
        expect((await s.query("SELECT count(*)::int AS n FROM bookings WHERE vehicle_id = $1", [v])).rows[0].n).toBe(1);
      },
      { rollback: true },
    );
    expect(await globalCounts(db)).toEqual(before);
    expect((await createOnce(db, req(v, at(BASE, 0), at(BASE, 240)))).result?.ok).toBe(true);
  });

  it("a race between failing and valid requests on the same window: one valid winner, failed ones leave nothing", async () => {
    const v = await createVehicle(db);
    const before = await globalCounts(db);
    const requests = Array.from({ length: 12 }, (_, i) =>
      i % 2 === 0
        ? req(v, at(BASE, 0), at(BASE, 240), {
            // Passes the exclusion constraint first, then fails on the second extra.
            extras: [
              { extraType: "gps", quantity: 1, priceKobo: 500_000 },
              { extraType: "jetpack", quantity: 1, priceKobo: 100 },
            ],
          }, i)
        : req(v, at(BASE, 0), at(BASE, 240), {}, i),
    );
    const outcomes = await raceCreate(racePool, requests, { commitDelayMs: 15 });

    const bad = outcomes.filter((_, i) => i % 2 === 0);
    const good = outcomes.filter((_, i) => i % 2 === 1);
    // Failing requests never commit: either the check violation (when they got the lock first)
    // or a plain conflict (when the valid winner already committed).
    for (const o of bad) {
      expect(isCommitted(o)).toBe(false);
      if (o.error) expect(o.error.code).toBe("23514");
      else expect(o.result).toMatchObject({ ok: false, code: "VEHICLE_UNAVAILABLE" });
    }
    expect(committed(good)).toHaveLength(1);
    for (const o of good.filter((o) => !isCommitted(o))) {
      expect(o.result).toMatchObject({ ok: false, code: "VEHICLE_UNAVAILABLE" });
    }

    const after = await globalCounts(db);
    expect(after.bookings - before.bookings).toBe(1);
    expect(after.booking_extras - before.booking_extras).toBe(GOOD_EXTRAS.length);
    expect(after.booking_status_history - before.booking_status_history).toBe(1);
    expect(after.booking_price_snapshots - before.booking_price_snapshots).toBe(1);
    // A failed request's lone valid extra ("gps" 500000) must not have survived.
    const extras = await db.query(
      "SELECT extra_type, quantity FROM booking_extras WHERE booking_id IN (SELECT id FROM bookings WHERE vehicle_id = $1) ORDER BY extra_type",
      [v],
    );
    expect(extras.rows).toEqual([
      { extra_type: "gps", quantity: 1 },
      { extra_type: "wifi", quantity: 2 },
    ]);
  });

  it("loyalty data is never touched by booking creation, failed or not", async () => {
    const before = await globalCounts(db);
    const v = await createVehicle(db);
    await createOnce(db, req(v, at(BASE, 0), at(BASE, 240)));
    await createOnce(db, req(v, at(BASE, 0), at(BASE, 240), { extras: [{ extraType: "nope", priceKobo: 1 }] }));
    const after = await globalCounts(db);
    expect(after.loyalty_transactions).toBe(before.loyalty_transactions);
    expect(after.loyalty_points).toBe(before.loyalty_points);
  });
});

// ---------------------------------------------------- 4. reference numbers

describe("booking reference numbers under concurrency", () => {
  it("30 parallel bookings on different vehicles all get distinct, well-formed references", async () => {
    const vehicles = await Promise.all(Array.from({ length: 30 }, () => createVehicle(db)));
    const outcomes = await raceCreate(
      racePool,
      vehicles.map((v, i) => req(v, at(BASE, 0), at(BASE, 240), {}, i)),
    );
    expect(committed(outcomes)).toHaveLength(30);
    const refs = outcomes.map((o) => o.result!.reference_number!);
    expect(new Set(refs).size).toBe(refs.length);
    for (const ref of refs) expect(ref).toMatch(/^HR-\d{8}-[0-9A-F]{6}$/);
    // Returned references are the stored ones.
    const stored = await db.query("SELECT reference_number FROM bookings WHERE id = ANY($1::uuid[])", [
      outcomes.map((o) => o.result!.booking_id),
    ]);
    expect(new Set(stored.rows.map((r) => r.reference_number))).toEqual(new Set(refs));
  });

  it("the whole database holds no duplicate references", async () => {
    const dup = await db.query(
      "SELECT reference_number FROM bookings GROUP BY reference_number HAVING count(*) > 1",
    );
    expect(dup.rows).toEqual([]);
  });
});
