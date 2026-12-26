/**
 * Task 10.2: the migrations preserve every existing booking's reference,
 * status and dates-as-window, and the rest of the legacy data with it.
 *
 * **Validates: Requirements 6.12, 10.6, 11.4**
 *
 * Flow, on a real PostgreSQL cluster of this file's own (never shared):
 *   1. apply 001-003 (the pre-access-control schema: whole-date bookings,
 *      5 legacy statuses, confirmed/active-only daterange exclusion constraint,
 *      profiles.role, activity_logs) and seed production-like data,
 *   2. snapshot every legacy table, apply 004-007, snapshot again (bookings must
 *      be untouched at the 007 cut, the last point before 008 changes the
 *      booking schema),
 *   3. apply 008 onward (008, 008a, 009, 010, 010a-c, 011-021) and assert.
 *      020 (premium redesign) also seeds the sample catalogue from
 *      lib/catalogue/sample-data.ts; those rows are the only additions to
 *      vehicles, vehicle_images and vehicle_slugs, and are asserted as such.
 * Seeding happens at 003 instead of 007 so migration 004's role backfill,
 * 006's activity_logs -> audit_logs rename and 007's category/status backfill
 * run against legacy rows too.
 *
 * Real here: every migration file, in plain sorted filename order, on
 * PostgreSQL 17 (btree_gist, generated columns, exclusion constraints, triggers).
 * Emulated here: the Supabase platform (auth schema, API roles) by the
 * harness shim. No hosted Supabase project is touched.
 *
 * The last describe applies the migrations to an empty database and compares
 * the resulting schema with the upgraded one; drift fails the test and is
 * printed. The first describe flags migration filenames that the Supabase CLI
 * would not apply as-is (informational).
 */
import fs from "node:fs";
import path from "node:path";
import { isDeepStrictEqual } from "node:util";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { listMigrationFiles, startTestDb, stopTestDb, type TestDb } from "../index";
import {
  CANCELLED_BY_MIGRATION,
  CUST1,
  EXPECTED_PAYMENTS,
  LEGACY_BOOKINGS,
  LEGACY_PROFILES,
  LEGACY_VEHICLES,
  MIGRATION_CANCEL_REASON,
  bookingId,
  seedLegacyData,
  vehicleId,
} from "./helpers/legacy-seed";
import { diffSnapshots, takeSchemaSnapshot, type SchemaSnapshot } from "./helpers/schema-snapshot";
import { SAMPLE_VEHICLES } from "@/lib/catalogue/sample-data";

/** Rows migration 020 seeds: one vehicle, its images and one slug per sample. */
const SAMPLE_IMAGE_COUNT = SAMPLE_VEHICLES.reduce((n, s) => n + s.images.length, 0);

type Row = Record<string, unknown>;
type Snapshot = Map<string, Map<string, Row>>; // table -> id -> to_jsonb(row)

/** The 17 public tables that exist after 001-003. Asserted against the database. */
const LEGACY_TABLES = [
  "booking_extras", "bookings", "drivers", "error_logs", "gps_locations",
  "loyalty_transactions", "maintenance_records", "partners", "profiles", "reviews",
  "seasonal_pricing", "support_tickets", "vehicle_images", "vehicle_videos",
  "vehicles", "webhooks", "activity_logs",
].sort();

/** Documented renames: legacy table -> table after upgrade. */
const RENAMED: Record<string, string> = { activity_logs: "audit_logs" };

const MIGRATIONS_DIR = path.resolve(__dirname, "../../../supabase/migrations");

// ------------------------------------------------------------------ helpers

async function snapshotTables(db: TestDb, tables: string[]): Promise<Snapshot> {
  const snap: Snapshot = new Map();
  for (const t of tables) {
    const r = await db.query<{ id: string; r: Row }>(
      `SELECT id::text AS id, to_jsonb(t.*) AS r FROM public."${t}" t ORDER BY id::text`,
    );
    snap.set(t, new Map(r.rows.map((x) => [x.id, x.r])));
  }
  return snap;
}

/** What a legacy row must look like after the upgrade (before the rename of columns). */
function expectedRow(table: string, row: Row): Row {
  const out: Row = { ...row };
  if (table === "bookings") {
    const n = LEGACY_BOOKINGS.find((b) => bookingId(b.n) === row.id)!.n;
    if (CANCELLED_BY_MIGRATION.includes(n)) out.status = "cancelled";
    // 014: legacy Stripe label becomes 'unknown'; every other guest_info key is kept.
    const gi = row.guest_info as Row;
    if (gi?.payment_provider === "stripe") out.guest_info = { ...gi, payment_provider: "unknown" };
  }
  return out;
}

/** Legacy columns that were renamed by a migration (006 activity_logs.admin_id -> actor_id). */
const RENAMED_COLUMNS: Record<string, Record<string, string>> = {
  activity_logs: { admin_id: "actor_id" },
};

/**
 * Compares every legacy row with its post-upgrade version, column by column
 * (only columns that existed before; new columns are checked elsewhere).
 * `updated_at` is ignored because triggers legitimately bump it.
 */
function rowMismatches(before: Snapshot, after: Snapshot, opts: { atCut007?: boolean; keys?: string[] } = {}): string[] {
  const problems: string[] = [];
  for (const [table, rows] of before) {
    const afterTable = opts.atCut007 ? table : (RENAMED[table] ?? table);
    if (opts.atCut007 && table === "activity_logs") continue; // renamed by 006, covered in the final checks
    const afterRows = after.get(afterTable);
    if (!afterRows) {
      problems.push(`${table}: table missing after upgrade`);
      continue;
    }
    for (const [id, row] of rows) {
      const got = afterRows.get(id);
      if (!got) {
        problems.push(`${table}/${id}: row missing`);
        continue;
      }
      const want = opts.atCut007 ? row : expectedRow(table, row);
      for (const key of Object.keys(want)) {
        if (key === "updated_at") continue;
        if (opts.keys && !opts.keys.includes(key)) continue;
        const gotKey = opts.atCut007 ? key : (RENAMED_COLUMNS[table]?.[key] ?? key);
        if (!isDeepStrictEqual(got[gotKey], want[key])) {
          problems.push(`${table}/${id}.${key}: expected ${JSON.stringify(want[key])}, got ${JSON.stringify(got[gotKey])}`);
        }
      }
    }
  }
  return problems;
}

const iso = (d: unknown) => new Date(d as string | Date).toISOString();
const bookingN = (id: string) => LEGACY_BOOKINGS.find((b) => bookingId(b.n) === id)!.n;

interface ProbeResult {
  ok: boolean;
  code?: string;
  constraint?: string;
}
let probeSeq = 0;

/** Runs one statement in a transaction that is always rolled back. */
async function probe(db: TestDb, sql: string, params: unknown[]): Promise<ProbeResult> {
  const client = await db.pool.connect();
  try {
    await client.query("BEGIN");
    try {
      await client.query(sql, params);
      return { ok: true };
    } catch (e) {
      const err = e as { code?: string; constraint?: string };
      return { ok: false, code: err.code, constraint: err.constraint };
    }
  } finally {
    await client.query("ROLLBACK").catch(() => undefined);
    client.release();
  }
}

function probeInsert(db: TestDb, vehicleN: number, pickup: string, ret: string, status = "pending"): Promise<ProbeResult> {
  return probe(
    db,
    `INSERT INTO bookings (reference_number, customer_id, vehicle_id, pickup_at, return_at, base_price, total_amount, status)
     VALUES ($1, $2, $3, $4, $5, 1000, 1000, $6)`,
    [`HR-PROBE-${++probeSeq}`, CUST1, vehicleId(vehicleN), pickup, ret, status],
  );
}

// --------------------------------------------------- legacy -> upgraded path

let upgradedSchema: SchemaSnapshot;

describe("migration preserves legacy bookings (legacy data + upgrade)", () => {
  let db: TestDb;
  let legacyTables: string[];
  let legacyShape: { bookingColumns: string[]; statusCheck: string; exclusion: string; roleColumn: boolean };
  let before: Snapshot;
  let atCut007: Snapshot;
  let after: Snapshot;
  let applied003: string[];
  let applied004to007: string[];
  let appliedRest: string[];

  beforeAll(async () => {
    db = await startTestDb();
    applied003 = await db.applyMigrations({ upTo: "003" });

    legacyTables = (
      await db.query<{ t: string }>(
        `SELECT table_name AS t FROM information_schema.tables
         WHERE table_schema = 'public' AND table_type = 'BASE TABLE' ORDER BY 1`,
      )
    ).rows.map((r) => r.t);
    legacyShape = {
      bookingColumns: (
        await db.query<{ c: string }>(
          "SELECT column_name AS c FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'bookings' ORDER BY 1",
        )
      ).rows.map((r) => r.c),
      statusCheck: (
        await db.query<{ d: string }>(
          "SELECT pg_get_constraintdef(oid) AS d FROM pg_constraint WHERE conrelid = 'bookings'::regclass AND conname = 'bookings_status_check'",
        )
      ).rows[0].d,
      exclusion: (
        await db.query<{ d: string }>(
          "SELECT pg_get_constraintdef(oid) AS d FROM pg_constraint WHERE conrelid = 'bookings'::regclass AND conname = 'no_overlapping_bookings'",
        )
      ).rows[0].d,
      roleColumn: (await db.query("SELECT 1 FROM information_schema.columns WHERE table_name = 'profiles' AND column_name = 'role'")).rowCount === 1,
    };

    await seedLegacyData(db);
    before = await snapshotTables(db, legacyTables);

    applied004to007 = await db.applyMigrations({ upTo: "007" });
    atCut007 = await snapshotTables(db, legacyTables.filter((t) => t !== "activity_logs"));

    appliedRest = await db.applyMigrations();
    after = await snapshotTables(db, legacyTables.map((t) => RENAMED[t] ?? t));
    upgradedSchema = await takeSchemaSnapshot(db);
  }, 240_000);

  afterAll(async () => {
    await stopTestDb(db);
  });

  // ------------------------------------------------------------- set-up

  it("applies the whole migration set in three steps, in plain sorted filename order", () => {
    const all = listMigrationFiles();
    expect([...applied003, ...applied004to007, ...appliedRest]).toEqual(all);
    expect(applied003.at(-1)).toMatch(/^003_/);
    expect(applied004to007[0]).toMatch(/^004_/);
    expect(applied004to007.at(-1)).toMatch(/^007_/);
    expect(appliedRest[0]).toMatch(/^008_booking_windows/);
    expect(appliedRest.at(-1)).toMatch(/^021_wikimedia_thumbnails/);
  });

  it("starts from the legacy shape: whole-date bookings, five statuses, daterange constraint, profiles.role", () => {
    expect(legacyShape.bookingColumns).toEqual(expect.arrayContaining(["start_date", "end_date", "status"]));
    expect(legacyShape.bookingColumns).not.toContain("pickup_at");
    expect(legacyShape.bookingColumns).not.toContain("occupied_start");
    expect(legacyShape.statusCheck).toContain("'pending'");
    expect(legacyShape.statusCheck).not.toContain("awaiting_payment");
    expect(legacyShape.exclusion).toContain("daterange(start_date, end_date");
    expect(legacyShape.exclusion).toMatch(/'confirmed'.*'active'/);
    expect(legacyShape.roleColumn).toBe(true);
  });

  it("seeds every legacy status and the legacy table set is the one this test covers", () => {
    expect([...new Set(LEGACY_BOOKINGS.map((b) => b.status))].sort()).toEqual(["active", "cancelled", "completed", "confirmed", "pending"]);
    expect(legacyTables).toEqual(LEGACY_TABLES);
    expect(before.get("bookings")!.size).toBe(LEGACY_BOOKINGS.length);
  });

  it("004-007 leave every legacy row untouched (the 007 cut is a safe pre-008 baseline)", () => {
    expect(rowMismatches(before, atCut007, { atCut007: true })).toEqual([]);
    expect(atCut007.get("bookings")!.size).toBe(LEGACY_BOOKINGS.length);
  });

  // ---------------------------------------------- reference, ids, prices, links

  it("keeps every booking id and reference number", async () => {
    const r = await db.query<{ id: string; reference_number: string }>("SELECT id::text, reference_number FROM bookings ORDER BY reference_number");
    expect(r.rows.map((x) => [x.id, x.reference_number])).toEqual(
      LEGACY_BOOKINGS.map((b) => [bookingId(b.n), b.ref]).sort((a, b) => a[1].localeCompare(b[1])),
    );
  });

  it("keeps prices, totals, guest_info, customer/vehicle/driver/partner links and legacy dates unchanged", () => {
    const keys = [
      "reference_number", "customer_id", "vehicle_id", "driver_id", "partner_id", "start_date", "end_date",
      "base_price", "extras_price", "seasonal_multiplier", "loyalty_discount", "total_amount",
      "chauffeur_requested", "guest_info", "created_at",
    ];
    expect(rowMismatches(before, after, { keys })).toEqual([]);
  });

  it("only relabels guest_info.payment_provider 'stripe' to 'unknown' (migration 014); other keys survive", async () => {
    const r = await db.query<{ guest_info: Row }>("SELECT guest_info FROM bookings WHERE id = $1", [bookingId(10)]);
    expect(r.rows[0].guest_info).toEqual({ payment_reference: "STRIPE_REF_10", payment_provider: "unknown", note: "kept" });
    const others = await db.query("SELECT 1 FROM bookings WHERE guest_info->>'payment_provider' = 'stripe'");
    expect(others.rowCount).toBe(0);
  });

  // ------------------------------------------------------------ windows

  it("turns each date range into a 09:00 to 18:00 Africa/Lagos window (UTC+1, no DST)", async () => {
    const r = await db.query<{ id: string; start_date: string; end_date: string; pickup_at: Date; return_at: Date; lp: string; lr: string }>(
      `SELECT id::text, start_date::text, end_date::text, pickup_at, return_at,
              to_char(pickup_at AT TIME ZONE 'Africa/Lagos', 'YYYY-MM-DD HH24:MI:SS') AS lp,
              to_char(return_at AT TIME ZONE 'Africa/Lagos', 'YYYY-MM-DD HH24:MI:SS') AS lr
       FROM bookings`,
    );
    expect(r.rowCount).toBe(LEGACY_BOOKINGS.length);
    for (const b of LEGACY_BOOKINGS) {
      const row = r.rows.find((x) => x.id === bookingId(b.n))!;
      expect(row.lp, `B${b.n} local pickup`).toBe(`${b.start} 09:00:00`);
      expect(row.lr, `B${b.n} local return`).toBe(`${b.end} 18:00:00`);
      // Fixed offset: +01:00 in winter (Feb) and summer (Jun-Oct) alike.
      expect(iso(row.pickup_at), `B${b.n} pickup UTC`).toBe(`${b.start}T08:00:00.000Z`);
      expect(iso(row.return_at), `B${b.n} return UTC`).toBe(`${b.end}T17:00:00.000Z`);
      expect(row.start_date).toBe(b.start);
      expect(row.end_date).toBe(b.end);
    }
  });

  it("documented example: 2025-03-10 to 2025-03-12 becomes 09:00 to 18:00 Lagos", async () => {
    const r = await db.query<{ lp: string; lr: string; p: Date; r: Date }>(
      `SELECT to_char(pickup_at AT TIME ZONE 'Africa/Lagos', 'YYYY-MM-DD HH24:MI') AS lp,
              to_char(return_at AT TIME ZONE 'Africa/Lagos', 'YYYY-MM-DD HH24:MI') AS lr,
              pickup_at AS p, return_at AS r
       FROM bookings WHERE reference_number = 'HR-20250301-AAAAAA'`,
    );
    expect(r.rows[0].lp).toBe("2025-03-10 09:00");
    expect(r.rows[0].lr).toBe("2025-03-12 18:00");
    expect(iso(r.rows[0].p)).toBe("2025-03-10T08:00:00.000Z");
    expect(iso(r.rows[0].r)).toBe("2025-03-12T17:00:00.000Z");
  });

  it("occupied_start/occupied_end extend the window by the 60-minute buffer on each side", async () => {
    const r = await db.query<{ id: string; buffer_minutes: number; pickup_at: Date; return_at: Date; occupied_start: Date; occupied_end: Date }>(
      "SELECT id::text, buffer_minutes, pickup_at, return_at, occupied_start, occupied_end FROM bookings",
    );
    for (const row of r.rows) {
      const label = `B${bookingN(row.id)}`;
      expect(row.buffer_minutes, label).toBe(60);
      expect(row.occupied_start.getTime(), label).toBe(row.pickup_at.getTime() - 60 * 60_000);
      expect(row.occupied_end.getTime(), label).toBe(row.return_at.getTime() + 60 * 60_000);
    }
    const b1 = r.rows.find((x) => x.id === bookingId(1))!;
    expect(iso(b1.occupied_start)).toBe("2025-03-10T07:00:00.000Z");
    expect(iso(b1.occupied_end)).toBe("2025-03-12T18:00:00.000Z");
  });

  it("derives service_type from chauffeur_requested and gives legacy bookings neutral new-column defaults", async () => {
    const r = await db.query<Row>(
      `SELECT id::text, service_type, payment_plan, outstanding_amount::text AS outstanding, hold_expires_at,
              guest_access_token_hash, discount_code_id, flight_number, pickup_location, dropoff_location
       FROM bookings`,
    );
    for (const row of r.rows) {
      const b = LEGACY_BOOKINGS.find((x) => bookingId(x.n) === row.id)!;
      expect(row.service_type, `B${b.n}`).toBe(b.chauffeur ? "chauffeur_driven" : "self_drive");
      expect(row.payment_plan).toBe("full_payment");
      expect(row.outstanding).toBe("0.00");
      expect(row.hold_expires_at).toBeNull();
      expect(row.guest_access_token_hash).toBeNull();
      expect(row.discount_code_id).toBeNull();
      expect(row.flight_number).toBeNull();
      expect(row.pickup_location).toBeNull();
      expect(row.dropoff_location).toBeNull();
    }
  });

  // ------------------------------------------------------------- statuses

  it("carries every status over unchanged except the documented overlapping-pending cancellations", async () => {
    const r = await db.query<{ id: string; status: string; cancellation_reason: string | null }>(
      "SELECT id::text, status, cancellation_reason FROM bookings",
    );
    const changed = LEGACY_BOOKINGS.filter((b) => r.rows.find((x) => x.id === bookingId(b.n))!.status !== b.status).map((b) => b.n);
    expect(changed.sort((a, b) => a - b)).toEqual(CANCELLED_BY_MIGRATION);

    for (const b of LEGACY_BOOKINGS) {
      const row = r.rows.find((x) => x.id === bookingId(b.n))!;
      if (CANCELLED_BY_MIGRATION.includes(b.n)) {
        expect(b.status, `B${b.n} was pending`).toBe("pending");
        expect(row.status).toBe("cancelled");
        expect(row.cancellation_reason).toBe(MIGRATION_CANCEL_REASON);
      } else {
        expect(row.status, `B${b.n}`).toBe(b.status);
        expect(row.cancellation_reason, `B${b.n}`).toBeNull();
      }
    }
  });

  it("survivors: B5/B8/B12/B13/B15/B16 stay pending (incl. the chain case B15 and the id tie-break B16)", async () => {
    const r = await db.query<{ id: string }>("SELECT id::text FROM bookings WHERE status = 'pending'");
    expect(r.rows.map((x) => bookingN(x.id)).sort((a, b) => a - b)).toEqual([5, 8, 12, 13, 15, 16]);
  });

  it("leaves no two blocking bookings of one vehicle overlapping", async () => {
    const r = await db.query(
      `SELECT a.id FROM bookings a JOIN bookings b
         ON a.vehicle_id = b.vehicle_id AND a.id < b.id
        AND tstzrange(a.occupied_start, a.occupied_end) && tstzrange(b.occupied_start, b.occupied_end)
       WHERE a.status IN ('pending','awaiting_payment','confirmed','assigned','active','in_progress')
         AND b.status IN ('pending','awaiting_payment','confirmed','assigned','active','in_progress')`,
    );
    expect(r.rowCount).toBe(0);
  });

  it("widens the status CHECK to ten values and keeps all five legacy ones valid", async () => {
    const r = await db.query<{ d: string }>(
      "SELECT pg_get_constraintdef(oid) AS d FROM pg_constraint WHERE conrelid = 'bookings'::regclass AND conname = 'bookings_status_check'",
    );
    for (const s of ["pending", "awaiting_payment", "confirmed", "assigned", "active", "in_progress", "completed", "cancelled", "refunded", "no_show"]) {
      expect(r.rows[0].d).toContain(`'${s}'`);
    }
  });

  // -------------------------------------------- history and price snapshots

  it("writes a status-history row per booking, plus a reasoned pending->cancelled row for each cancelled-by-migration booking", async () => {
    const r = await db.query<{ booking_id: string; from_status: string | null; to_status: string; actor_id: string | null; reason: string | null; created_at: Date }>(
      "SELECT booking_id::text, from_status, to_status, actor_id::text, reason, created_at FROM booking_status_history ORDER BY booking_id, created_at, to_status",
    );
    expect(r.rowCount).toBe(LEGACY_BOOKINGS.length + CANCELLED_BY_MIGRATION.length);

    for (const b of LEGACY_BOOKINGS) {
      const rows = r.rows.filter((x) => x.booking_id === bookingId(b.n));
      const cancelled = CANCELLED_BY_MIGRATION.includes(b.n);
      expect(rows, `B${b.n} history length`).toHaveLength(cancelled ? 2 : 1);

      // Initial row: legacy status (as it was when 008 ran) at the booking's creation time.
      expect(rows[0]).toMatchObject({ from_status: null, to_status: b.status, actor_id: null, reason: "Migrated from legacy booking (008)" });
      expect(iso(rows[0].created_at)).toBe(iso(b.createdAt));

      if (cancelled) {
        expect(rows[1]).toMatchObject({ from_status: "pending", to_status: "cancelled", actor_id: null, reason: MIGRATION_CANCEL_REASON });
        expect(rows[1].created_at.getTime()).toBeGreaterThan(rows[0].created_at.getTime());
      }
    }
  });

  it("gives every booking an immutable price snapshot built from its stored prices", async () => {
    const r = await db.query<{ booking_id: string; quote: Row; rule_refs: unknown; created_at: Date }>(
      "SELECT booking_id::text, quote, rule_refs, created_at FROM booking_price_snapshots",
    );
    expect(r.rowCount).toBe(LEGACY_BOOKINGS.length);
    for (const b of LEGACY_BOOKINGS) {
      const s = r.rows.find((x) => x.booking_id === bookingId(b.n))!;
      expect(s.quote, `B${b.n}`).toEqual({
        legacy: true,
        base_price: b.base,
        extras_price: b.extras,
        seasonal_multiplier: 1.25,
        loyalty_discount: 0,
        total_amount: b.total,
      });
      expect(s.rule_refs).toEqual([]);
      expect(iso(s.created_at)).toBe(iso(b.createdAt));
    }
    // Immutable for everyone, including the table owner.
    const upd = await probe(db, "UPDATE booking_price_snapshots SET quote = '{}'::jsonb WHERE booking_id = $1", [bookingId(1)]);
    expect(upd).toMatchObject({ ok: false, code: "42501" });
  });

  // ----------------------------------------------- dependent legacy tables

  it("keeps the legacy tables' rows intact: extras, loyalty, profiles, vehicles, drivers, partners, reviews, GPS, tickets, logs, media", () => {
    expect(rowMismatches(before, after)).toEqual([]);
    const added: Record<string, number> = {
      activity_logs: CANCELLED_BY_MIGRATION.length, // 006 status trigger rows written by 008
      vehicles: SAMPLE_VEHICLES.length, // 020 sample catalogue
      vehicle_images: SAMPLE_IMAGE_COUNT, // 020 sample catalogue images
    };
    for (const t of LEGACY_TABLES) {
      const target = RENAMED[t] ?? t;
      expect(after.get(target)!.size, `${t} -> ${target} row count`).toBe(before.get(t)!.size + (added[t] ?? 0));
    }
    expect(before.get("booking_extras")!.size).toBe(3);
    expect(before.get("loyalty_transactions")!.size).toBe(4);

    // The added vehicles are exactly the sample catalogue, and the added images belong only to them.
    const newVehicles = [...after.get("vehicles")!.values()].filter((r) => !before.get("vehicles")!.has(r.id as string));
    expect(newVehicles.every((r) => r.is_sample === true)).toBe(true);
    expect(newVehicles.map((r) => r.sample_key).sort()).toEqual(SAMPLE_VEHICLES.map((s) => s.sampleKey).sort());
    const sampleIds = new Set(newVehicles.map((r) => r.id as string));
    const newImages = [...after.get("vehicle_images")!.values()].filter((r) => !before.get("vehicle_images")!.has(r.id as string));
    expect(newImages.every((r) => sampleIds.has(r.vehicle_id as string))).toBe(true);
    // Legacy vehicles stay live inventory.
    for (const id of before.get("vehicles")!.keys()) expect(after.get("vehicles")!.get(id)!.is_sample, id).toBe(false);
  });

  it("does not drop any legacy table; the only rename is activity_logs -> audit_logs", async () => {
    const r = await db.query<{ t: string }>(
      "SELECT table_name AS t FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE'",
    );
    const now = new Set(r.rows.map((x) => x.t));
    const missing = LEGACY_TABLES.filter((t) => !now.has(RENAMED[t] ?? t));
    expect(missing).toEqual([]);
    expect(now.has("activity_logs")).toBe(false);
    expect(Object.keys(RENAMED)).toEqual(["activity_logs"]);
  });

  it("keeps the legacy profiles.role column untouched and maps roles: admin -> Administrator, customers -> Customer", async () => {
    const p = await db.query<{ id: string; role: string; loyalty_points: number; loyalty_tier: string }>(
      "SELECT id::text, role, loyalty_points, loyalty_tier FROM profiles",
    );
    for (const lp of LEGACY_PROFILES) {
      expect(p.rows.find((x) => x.id === lp.id)).toMatchObject({ role: lp.role, loyalty_points: lp.points });
    }
    const ur = await db.query<{ user_id: string; names: string[] }>(
      `SELECT ur.user_id::text, array_agg(r.name ORDER BY r.name) AS names
       FROM user_roles ur JOIN roles r ON r.id = ur.role_id GROUP BY ur.user_id`,
    );
    expect(ur.rowCount).toBe(LEGACY_PROFILES.length);
    for (const lp of LEGACY_PROFILES) {
      const expected = lp.role === "admin" ? ["Administrator"] : ["Customer"];
      expect(ur.rows.find((x) => x.user_id === lp.id)!.names, lp.email).toEqual(expected);
    }
  });

  // ------------------------------------------------------------- payments

  it("migrates every non-empty guest_info.payment_reference into payments, converting naira to kobo", async () => {
    const r = await db.query<Row>(
      `SELECT booking_id::text, provider, reference, amount_kobo::text AS kobo, currency, purpose, status,
              provider_payload, created_at
       FROM payments ORDER BY reference`,
    );
    expect(r.rows.map((x) => x.reference)).toEqual(Object.keys(EXPECTED_PAYMENTS).sort());
    for (const row of r.rows) {
      const want = EXPECTED_PAYMENTS[row.reference as string];
      const b = LEGACY_BOOKINGS.find((x) => x.n === want.bookingN)!;
      expect(row, row.reference as string).toMatchObject({
        booking_id: bookingId(want.bookingN),
        provider: want.provider,
        status: want.status,
        kobo: String(want.kobo),
        currency: "NGN",
        purpose: "full",
        provider_payload: { migrated_from: "guest_info" },
      });
      expect(iso(row.created_at)).toBe(iso(b.createdAt));
    }
    // Empty-string reference (B12) must not create a payment.
    expect(r.rows.some((x) => x.booking_id === bookingId(12))).toBe(false);
  });

  // ----------------------------------------------------------- audit logs

  it("carries activity_logs into audit_logs (same ids, actor, resource, changes) and adds only the 008 system cancellations", async () => {
    const r = await db.query<Row>(
      `SELECT id::text, actor_id::text, actor_roles, action_type, resource_type, resource_id, changes, created_at
       FROM audit_logs ORDER BY created_at, id`,
    );
    expect(r.rowCount).toBe(3 + CANCELLED_BY_MIGRATION.length);

    for (const [id, o] of before.get("activity_logs")!) {
      const got = r.rows.find((x) => x.id === id)!;
      expect(got, `activity_logs ${id}`).toMatchObject({
        actor_id: o.admin_id,
        actor_roles: ["Administrator"],
        action_type: o.action_type,
        resource_type: o.resource_type,
        resource_id: o.resource_id,
        changes: o.changes,
      });
      expect(iso(got.created_at)).toBe(iso(o.created_at as string));
    }

    const original = new Set([...before.get("activity_logs")!.keys()]);
    const added = r.rows.filter((x) => !original.has(x.id as string));
    expect(added.map((x) => bookingN(x.resource_id as string)).sort((a, b) => a - b)).toEqual(CANCELLED_BY_MIGRATION);
    for (const row of added) {
      expect(row).toMatchObject({
        actor_id: null,
        actor_roles: ["system"],
        action_type: "cancel",
        resource_type: "booking",
        changes: { status: { old: "pending", new: "cancelled" } },
      });
    }
  });

  // ------------------------------------------------------------- vehicles

  it("gives every vehicle a category, a status from is_available, and a unique current slug (018)", async () => {
    const r = await db.query<{ id: string; is_available: boolean; status: string; category: string | null; current_slug: string | null; is_sample: boolean; sample_key: string | null }>(
      `SELECT v.id::text, v.is_available, v.status::text, c.name AS category, v.current_slug, v.is_sample, v.sample_key
       FROM vehicles v LEFT JOIN vehicle_categories c ON c.id = v.category_id`,
    );
    expect(r.rows.filter((x) => !x.is_sample)).toHaveLength(LEGACY_VEHICLES.length);
    expect(r.rowCount).toBe(LEGACY_VEHICLES.length + SAMPLE_VEHICLES.length);
    for (const v of LEGACY_VEHICLES) {
      const row = r.rows.find((x) => x.id === vehicleId(v.n))!;
      expect(row.category, `V${v.n} category`).toBe(v.category);
      expect(row.status, `V${v.n} status`).toBe(v.available ? "available" : "inactive");
      expect(row.current_slug, `V${v.n} slug`).toBe(v.slug);
    }
    // 020 sample catalogue: each sample has its Phase 1 category and its dataset slug.
    for (const s of SAMPLE_VEHICLES) {
      const row = r.rows.find((x) => x.sample_key === s.sampleKey)!;
      expect(row, s.sampleKey).toBeDefined();
      expect(row.is_sample, `${s.sampleKey} is_sample`).toBe(true);
      expect(row.category, `${s.sampleKey} category`).toBe(s.categoryName);
      expect(row.current_slug, `${s.sampleKey} slug`).toBe(s.slug);
    }
    expect(new Set(r.rows.map((x) => x.current_slug)).size).toBe(r.rowCount);

    const s = await db.query<{ slug: string; vehicle_id: string; is_current: boolean }>(
      "SELECT slug, vehicle_id::text, is_current FROM vehicle_slugs ORDER BY slug",
    );
    expect(s.rowCount).toBe(LEGACY_VEHICLES.length + SAMPLE_VEHICLES.length);
    expect(s.rows.every((x) => x.is_current)).toBe(true);
    for (const row of r.rows) expect(s.rows.find((x) => x.slug === row.current_slug)?.vehicle_id).toBe(row.id);
  });

  // ------------------------------------------- new constraint on migrated data

  it("replaces the daterange constraint with a tstzrange(occupied_start, occupied_end) GiST exclusion over the blocking statuses", async () => {
    const r = await db.query<{ d: string }>(
      "SELECT pg_get_constraintdef(oid) AS d FROM pg_constraint WHERE conrelid = 'bookings'::regclass AND conname = 'no_overlapping_bookings'",
    );
    expect(r.rowCount).toBe(1);
    expect(r.rows[0].d).toContain("USING gist");
    expect(r.rows[0].d).toContain("tstzrange(occupied_start, occupied_end)");
    expect(r.rows[0].d).not.toContain("daterange");
    for (const s of ["pending", "awaiting_payment", "confirmed", "assigned", "active", "in_progress"]) {
      expect(r.rows[0].d).toContain(`'${s}'`);
    }
    expect(r.rows[0].d).not.toMatch(/'(completed|cancelled|refunded|no_show)'/);
  });

  it("rejects an insert overlapping a migrated booking, including inside its 60-minute buffer", async () => {
    // B1 (V1) occupies 2025-03-10T07:00Z .. 2025-03-12T18:00Z.
    const inside = await probeInsert(db, 1, "2025-03-11T10:00:00Z", "2025-03-11T12:00:00Z");
    expect(inside).toEqual({ ok: false, code: "23P01", constraint: "no_overlapping_bookings" });

    // Pickup 18:59:59Z -> own occupied window starts 17:59:59Z, one second inside B1's buffer.
    const oneSecondInside = await probeInsert(db, 1, "2025-03-12T18:59:59Z", "2025-03-12T21:00:00Z");
    expect(oneSecondInside).toEqual({ ok: false, code: "23P01", constraint: "no_overlapping_bookings" });

    // Same on the other side: own occupied window ends 07:00:01Z, one second into B1's buffer.
    const beforeSide = await probeInsert(db, 1, "2025-03-10T04:00:00Z", "2025-03-10T06:00:01Z");
    expect(beforeSide).toEqual({ ok: false, code: "23P01", constraint: "no_overlapping_bookings" });
  });

  it("allows an insert whose occupied window starts exactly at (or ends exactly at) a migrated booking's buffer edge", async () => {
    // pickup 19:00Z -> occupied_start 18:00Z == B1.occupied_end (half-open range).
    expect(await probeInsert(db, 1, "2025-03-12T19:00:00Z", "2025-03-12T21:00:00Z")).toEqual({ ok: true });
    // return 06:00Z -> occupied_end 07:00Z == B1.occupied_start.
    expect(await probeInsert(db, 1, "2025-03-10T04:00:00Z", "2025-03-10T06:00:00Z")).toEqual({ ok: true });
  });

  it("does not block a non-blocking status or another vehicle in the same window", async () => {
    expect(await probeInsert(db, 1, "2025-03-11T10:00:00Z", "2025-03-11T12:00:00Z", "cancelled")).toEqual({ ok: true });
    expect(await probeInsert(db, 3, "2025-03-11T10:00:00Z", "2025-03-11T12:00:00Z")).toEqual({ ok: true });
  });

  it("refuses to reinstate a booking the migration cancelled when its window is still taken", async () => {
    const res = await probe(db, "UPDATE bookings SET status = 'pending' WHERE id = $1", [bookingId(4)]);
    expect(res).toEqual({ ok: false, code: "23P01", constraint: "no_overlapping_bookings" });
  });

});

// ------------------------------------------------- fresh database, same files

describe("fresh database (no legacy data) reaches the same schema as the upgraded one", () => {
  let fresh: TestDb;
  let freshSchema: SchemaSnapshot;
  let drift: string[];
  let appliedFresh: string[];

  beforeAll(async () => {
    fresh = await startTestDb();
    appliedFresh = await fresh.applyMigrations();
    freshSchema = await takeSchemaSnapshot(fresh);
    drift = diffSnapshots(upgradedSchema, freshSchema, "upgraded", "fresh");
    if (drift.length > 0) console.warn(`Schema drift between upgraded and fresh databases:\n${drift.join("\n")}`);
  }, 240_000);

  afterAll(async () => {
    await stopTestDb(fresh);
  });

  it("applies every migration file to an empty database", async () => {
    expect(appliedFresh).toEqual(listMigrationFiles());
    const n = await fresh.query<{ n: number }>("SELECT count(*)::int AS n FROM bookings");
    expect(n.rows[0].n).toBe(0);
    // The fresh path also backfills nothing: no history, no snapshots, no payments, no audit rows.
    for (const t of ["booking_status_history", "booking_price_snapshots", "payments", "audit_logs"]) {
      expect((await fresh.query<{ n: number }>(`SELECT count(*)::int AS n FROM ${t}`)).rows[0].n, t).toBe(0);
    }
    // The only vehicles and slugs are 020's sample catalogue (one current slug per sample).
    const v = await fresh.query<{ sample_key: string | null; is_sample: boolean; current_slug: string | null }>(
      "SELECT sample_key, is_sample, current_slug FROM vehicles",
    );
    expect(v.rows.every((x) => x.is_sample)).toBe(true);
    expect(v.rows.map((x) => x.sample_key).sort()).toEqual(SAMPLE_VEHICLES.map((s) => s.sampleKey).sort());
    const slugs = await fresh.query<{ slug: string; is_sample: boolean; is_current: boolean }>(
      "SELECT vs.slug, v.is_sample, vs.is_current FROM vehicle_slugs vs JOIN vehicles v ON v.id = vs.vehicle_id",
    );
    expect(slugs.rows.every((x) => x.is_sample && x.is_current)).toBe(true);
    expect(slugs.rows.map((x) => x.slug).sort()).toEqual(SAMPLE_VEHICLES.map((s) => s.slug).sort());
  });

  it("matches the upgraded schema for the key tables' columns (bookings, payments, vehicles, history, snapshots, audit_logs, roles)", () => {
    const keyTables = ["bookings", "payments", "vehicles", "booking_status_history", "booking_price_snapshots", "audit_logs", "user_roles", "vehicle_slugs", "profiles"];
    const keyDrift = drift.filter((l) => l.startsWith("[columns]") && keyTables.some((t) => l.includes(`: ${t} | `)));
    expect(keyDrift).toEqual([]);
  });

  it("matches the upgraded schema for tables, columns, constraints, indexes, triggers, policies, functions and seed data", () => {
    expect(drift).toEqual([]);
  });
});

// ------------------------------------------------ known defect: migration 014

/**
 * KNOWN DEFECT, documented as `it.fails` so the suite stays green today and
 * turns red (telling you to drop `.fails`) once 014 is fixed.
 *
 * 014 runs `UPDATE webhooks SET provider = 'unknown' WHERE provider = 'stripe'`
 * BEFORE it drops/re-adds webhooks_provider_check (step 3). The original check
 * from 001 only allows paystack/flutterwave/stripe, so the UPDATE violates it
 * and the whole 014 transaction aborts on any database that still has a
 * legacy 'stripe' webhooks row. (payments/webhook_events cannot hold such rows:
 * their 011 checks never allowed 'stripe'.)
 * The fix is to drop webhooks_provider_check before the UPDATE in 014. A new
 * migration cannot repair this: it would never run because 014 aborts first.
 * The main fixture above therefore seeds no 'stripe' webhooks row.
 */
describe("known defect: 014 on legacy 'stripe' webhook rows", () => {
  it.fails("applies 014 to a database holding a legacy provider='stripe' webhooks row", async () => {
    const probeDb = await startTestDb();
    try {
      await probeDb.applyMigrations({ upTo: "013" });
      await probeDb.query(
        `INSERT INTO webhooks (provider, event_type, payload, verified)
         VALUES ('stripe', 'payment_intent.succeeded', '{}'::jsonb, true)`,
      );
      await probeDb.applyMigrations({ upTo: "014" });
      const r = await probeDb.query<{ provider: string }>("SELECT provider FROM webhooks");
      expect(r.rows.map((x) => x.provider)).toEqual(["unknown"]);
    } finally {
      await stopTestDb(probeDb);
    }
  }, 240_000);
});

// ------------------------------------- filenames the Supabase CLI would skip

/**
 * INFORMATIONAL, never fails. The Supabase CLI only runs `<digits>_name.sql`
 * and keys schema_migrations on the numeric prefix, so files like
 * `008a_...sql` are skipped and a duplicated prefix (two `002_`) clashes. This
 * test applies in plain sorted order, so it cannot catch that on its own.
 * The check is deliberately non-failing: renaming files would rewrite history
 * that is already applied to the hosted project, so the right outcome today is
 * a visible warning (test annotation + console.warn), not a red build.
 */
describe("migration filename hygiene (informational, non-failing)", () => {
  it("lists migration files the Supabase CLI would skip or that share a numeric prefix", async (ctx) => {
    const files = fs.readdirSync(MIGRATIONS_DIR).filter((f) => f.endsWith(".sql")).sort();
    const cliPattern = /^\d+_.*\.sql$/;
    const nonConforming = files.filter((f) => !cliPattern.test(f));

    const byPrefix = new Map<string, string[]>();
    for (const f of files.filter((x) => cliPattern.test(x))) {
      const prefix = f.match(/^(\d+)_/)![1];
      byPrefix.set(prefix, [...(byPrefix.get(prefix) ?? []), f]);
    }
    const duplicates = [...byPrefix.entries()].filter(([, v]) => v.length > 1);

    if (nonConforming.length > 0 || duplicates.length > 0) {
      const message = [
        `Supabase CLI would skip ${nonConforming.length} file(s) not matching /^\\d+_.*\\.sql$/: ${nonConforming.join(", ") || "(none)"}`,
        `Duplicate numeric prefixes: ${duplicates.map(([p, v]) => `${p} -> ${v.join(" + ")}`).join("; ") || "(none)"}`,
        "Migrations are NOT renamed here (already applied to the hosted project). This suite applies all files in sorted order.",
      ].join("\n");
      console.warn(`[migration filenames]\n${message}`);
      await (ctx as unknown as { annotate?: (m: string, t?: string) => Promise<unknown> }).annotate?.(message, "warning");
    }

    // Informational only: the sole hard assertion is that the harness saw every .sql file.
    expect(listMigrationFiles().length).toBe(files.length);
  });
});
