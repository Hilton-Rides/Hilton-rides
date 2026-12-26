/**
 * Helpers for the create_booking_tx integration tests (task 15.6).
 *
 * `raceCreate` is the core: it opens one real connection per request, starts a
 * transaction on each, switches to `service_role` (the only role allowed to
 * EXECUTE create_booking_tx), waits on a barrier so every request fires at the
 * same moment, runs the real SQL function and commits. Nothing is mocked.
 */
import type { Pool, PoolClient } from "pg";
import type { TestDb } from "../../index";

export const SERVICE_TYPE = "self_drive";
/** Matches the 009 default `buffer_minutes` setting. */
export const BUFFER_MIN = 60;
export const BLOCKING_STATUSES = [
  "pending",
  "awaiting_payment",
  "confirmed",
  "assigned",
  "active",
  "in_progress",
] as const;

const MIN = 60_000;

/** ISO timestamp `minutes` after `base` (an ISO string). */
export function at(base: string, minutes: number): string {
  return new Date(Date.parse(base) + minutes * MIN).toISOString();
}

export interface QuoteOptions {
  totalKobo?: number;
  baseKobo?: number;
  dueKobo?: number;
  extrasKobo?: number;
  discountCodeId?: string;
}

/** Minimal camelCase Quote as produced by computeQuote (integer kobo). */
export function makeQuote(o: QuoteOptions = {}): Record<string, unknown> {
  const extras = o.extrasKobo ?? 0;
  const base = o.baseKobo ?? 5_000_000;
  const total = o.totalKobo ?? base + extras;
  return {
    baseKobo: base,
    totalKobo: total,
    amountDueNowKobo: o.dueKobo ?? total,
    loyaltyDiscountKobo: 0,
    discountCodeId: o.discountCodeId ?? null,
    lineItems: [
      { kind: "base", amountKobo: base },
      ...(extras > 0 ? [{ kind: "extra", amountKobo: extras }] : []),
    ],
    ruleRefs: [{ ruleId: "test-rule", version: 1 }],
  };
}

export interface ExtraInput {
  extraType: string;
  quantity?: number;
  priceKobo: number;
}

export interface CreateRequest {
  customerId: string;
  vehicleId: string;
  pickupAt: string;
  returnAt: string;
  quote?: unknown;
  extras?: unknown;
}

const CREATE_SQL = `SELECT create_booking_tx($1::uuid, $2::uuid, $3, $4::timestamptz, $5::timestamptz, $6::jsonb, $7::jsonb) AS r`;

function paramsOf(r: CreateRequest): unknown[] {
  return [
    r.customerId,
    r.vehicleId,
    SERVICE_TYPE,
    r.pickupAt,
    r.returnAt,
    JSON.stringify(r.quote ?? makeQuote()),
    JSON.stringify(r.extras ?? []),
  ];
}

export interface CreateOutcome {
  /** The function's jsonb result, when the call returned. */
  result?: { ok: boolean; code?: string; booking_id?: string; reference_number?: string; hold_expires_at?: string };
  /** A propagated database error (the whole transaction was rolled back). */
  error?: { code?: string; message: string };
}

export function isCommitted(o: CreateOutcome): boolean {
  return o.result?.ok === true;
}

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export interface RaceOptions {
  /**
   * Delay (ms, per request, indexed like `requests`) between the function call
   * and COMMIT. A non-zero delay keeps the winner's uncommitted row in place
   * while the others try to insert, which is what forces them to block on the
   * exclusion constraint instead of merely reading committed data.
   */
  commitDelayMs?: number | ((index: number) => number);
}

/**
 * Fires all requests at once from separate connections of `pool`, each in its own
 * transaction. `pool.max` must be >= requests.length.
 */
export async function raceCreate(
  pool: Pool,
  requests: CreateRequest[],
  options: RaceOptions = {},
): Promise<CreateOutcome[]> {
  const clients: PoolClient[] = await Promise.all(requests.map(() => pool.connect()));
  let release!: () => void;
  const barrier = new Promise<void>((res) => (release = res));
  const delayOf = (i: number) =>
    typeof options.commitDelayMs === "function" ? options.commitDelayMs(i) : (options.commitDelayMs ?? 0);

  try {
    const runs = requests.map(async (req, i): Promise<CreateOutcome> => {
      const c = clients[i];
      await c.query("BEGIN");
      await c.query("SET LOCAL ROLE service_role");
      await barrier;
      try {
        const res = await c.query(CREATE_SQL, paramsOf(req));
        const d = delayOf(i);
        if (d > 0) await sleep(d);
        await c.query("COMMIT");
        return { result: res.rows[0].r };
      } catch (e) {
        await c.query("ROLLBACK").catch(() => undefined);
        const err = e as { code?: string; message: string };
        return { error: { code: err.code, message: err.message } };
      }
    });
    // Let every client reach the barrier, then release them together.
    await sleep(25);
    release();
    return await Promise.all(runs);
  } finally {
    release();
    for (const c of clients) c.release();
  }
}

/** One call in its own committed service_role transaction. */
export async function createOnce(db: TestDb, req: CreateRequest): Promise<CreateOutcome> {
  const [o] = await raceCreate(db.pool, [req]);
  return o;
}

// ----------------------------------------------------------------- counts

export interface RowCounts {
  bookings: number;
  booking_extras: number;
  booking_status_history: number;
  booking_price_snapshots: number;
  discount_code_reservations: number;
  discount_used_count: number;
  loyalty_transactions: number;
  loyalty_points: number;
}

/** Whole-database row counts of every table create_booking_tx writes (or must not touch). */
export async function globalCounts(db: TestDb): Promise<RowCounts> {
  const r = await db.query(
    `SELECT (SELECT count(*) FROM bookings)::int AS bookings,
            (SELECT count(*) FROM booking_extras)::int AS booking_extras,
            (SELECT count(*) FROM booking_status_history)::int AS booking_status_history,
            (SELECT count(*) FROM booking_price_snapshots)::int AS booking_price_snapshots,
            (SELECT count(*) FROM discount_code_reservations)::int AS discount_code_reservations,
            (SELECT COALESCE(sum(used_count), 0) FROM discount_codes)::int AS discount_used_count,
            (SELECT count(*) FROM loyalty_transactions)::int AS loyalty_transactions,
            (SELECT COALESCE(sum(loyalty_points), 0) FROM profiles)::int AS loyalty_points`,
  );
  return r.rows[0] as RowCounts;
}

export interface VehicleCounts {
  bookings: number;
  extras: number;
  history: number;
  snapshots: number;
  reservations: number;
}

/** Row counts of one vehicle's bookings and their children. */
export async function vehicleCounts(db: TestDb, vehicleId: string): Promise<VehicleCounts> {
  const r = await db.query(
    `WITH b AS (SELECT id FROM bookings WHERE vehicle_id = $1)
     SELECT (SELECT count(*) FROM b)::int AS bookings,
            (SELECT count(*) FROM booking_extras WHERE booking_id IN (SELECT id FROM b))::int AS extras,
            (SELECT count(*) FROM booking_status_history WHERE booking_id IN (SELECT id FROM b))::int AS history,
            (SELECT count(*) FROM booking_price_snapshots WHERE booking_id IN (SELECT id FROM b))::int AS snapshots,
            (SELECT count(*) FROM discount_code_reservations WHERE booking_id IN (SELECT id FROM b))::int AS reservations`,
    [vehicleId],
  );
  return r.rows[0] as VehicleCounts;
}

/** Number of pairs of blocking bookings on one vehicle whose occupied windows overlap (must be 0). */
export async function overlappingPairs(db: TestDb, vehicleId?: string): Promise<number> {
  const r = await db.query(
    `SELECT count(*)::int AS n
       FROM bookings a
       JOIN bookings b ON a.vehicle_id = b.vehicle_id AND a.id < b.id
      WHERE a.status = ANY($1::text[]) AND b.status = ANY($1::text[])
        AND tstzrange(a.occupied_start, a.occupied_end) && tstzrange(b.occupied_start, b.occupied_end)
        AND ($2::uuid IS NULL OR a.vehicle_id = $2::uuid)`,
    [BLOCKING_STATUSES, vehicleId ?? null],
  );
  return r.rows[0].n as number;
}

/** Half-open overlap of two occupied windows, in epoch ms. */
export function occupiedOverlap(
  a: { pickup: number; ret: number },
  b: { pickup: number; ret: number },
): boolean {
  const as = a.pickup - BUFFER_MIN * MIN;
  const ae = a.ret + BUFFER_MIN * MIN;
  const bs = b.pickup - BUFFER_MIN * MIN;
  const be = b.ret + BUFFER_MIN * MIN;
  return as < be && bs < ae;
}
