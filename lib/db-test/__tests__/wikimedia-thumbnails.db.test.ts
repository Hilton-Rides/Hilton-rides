/**
 * Migration 021 (premium-redesign task 14.6): Wikimedia originals become
 * standard thumbnails, and the price check requires a rate for live vehicles.
 *
 * **Validates: Requirements 11.1, 11.7, 12.2, 12.4, 13.8, 13.9**
 *
 * Runs on this file's own embedded PostgreSQL cluster: migrations up to 020,
 * then production-like rows (originals, thumbnails, non-Wikimedia refs,
 * colliding originals, a live vehicle without a rate, bookings), then 021.
 * No hosted Supabase project is touched.
 */
import fs from "node:fs";
import path from "node:path";
import { isDeepStrictEqual } from "node:util";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { SAMPLE_VEHICLES } from "@/lib/catalogue/sample-data";
import { resolveImageRef } from "@/lib/images/resolver";
import { createBooking, createUser, createVehicle, startTestDb, stopTestDb, type TestDb } from "../index";

const MIGRATION_021 = path.resolve(__dirname, "../../../supabase/migrations/021_wikimedia_thumbnails.sql");
const C = "https://upload.wikimedia.org/wikipedia/commons";
const SUPABASE = "https://abc.supabase.co";
const resolved = (ref: string) => resolveImageRef(ref, { supabaseUrl: SUPABASE })?.url ?? null;

const ATTR_Y = {
  author: "Vauxford",
  licence: "CC BY-SA 4.0",
  licenceUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
  sourceUrl: "https://commons.wikimedia.org/wiki/File:Dup.jpg",
};

type Row = Record<string, unknown>;

let db: TestDb;
let applied021: string[];
let vA: string; // live, priced: one image per kind of reference
let vB: string; // live: primary original + the same file's thumbnail already stored
let vC: string; // live: the same original twice (with and without ?utm query) + another original
let vNull: string; // live with no rate (allowed by 020's check)
const img: Record<string, { id: string; url: string }> = {};
let vehiclesBefore: Map<string, Row>;
let bookingsBefore: Map<string, Row>;
let imagesBefore: Map<string, Row>;
let auditBefore: number;

async function addImage(
  key: string,
  vehicleId: string,
  url: string,
  order: number,
  o: { primary?: boolean; view?: string | null; attribution?: object | null } = {},
): Promise<void> {
  const r = await db.query<{ id: string }>(
    `INSERT INTO vehicle_images (vehicle_id, image_url, display_order, is_primary, image_view, attribution)
     VALUES ($1, $2, $3, $4, $5, $6) RETURNING id::text`,
    [vehicleId, url, order, o.primary ?? false, o.view ?? null, o.attribution ? JSON.stringify(o.attribution) : null],
  );
  img[key] = { id: r.rows[0].id, url };
}

async function snapshot(table: string): Promise<Map<string, Row>> {
  const r = await db.query<{ id: string; r: Row }>(`SELECT id::text AS id, to_jsonb(t.*) AS r FROM ${table} t`);
  return new Map(r.rows.map((x) => [x.id, x.r]));
}

async function imageRow(id: string) {
  const r = await db.query<{ image_url: string; is_primary: boolean; display_order: number; image_view: string | null; attribution: Row | null }>(
    "SELECT image_url, is_primary, display_order, image_view, attribution FROM vehicle_images WHERE id = $1",
    [id],
  );
  return r.rows[0];
}

/** Runs one statement in a transaction that is always rolled back. */
async function probe(sql: string, params: unknown[] = []) {
  const client = await db.pool.connect();
  try {
    await client.query("BEGIN");
    try {
      await client.query(sql, params);
      return { ok: true as const };
    } catch (e) {
      const err = e as { code?: string; constraint?: string };
      return { ok: false as const, code: err.code, constraint: err.constraint };
    }
  } finally {
    await client.query("ROLLBACK").catch(() => undefined);
    client.release();
  }
}

const insertVehicle = (price: number | null, isSample: boolean) =>
  probe(
    `INSERT INTO vehicles (brand, model, year, type, passengers, transmission, price_per_day, is_sample)
     VALUES ('Probe', 'P-' || md5(random()::text), 2023, 'sedan', 4, 'automatic', $1, $2)`,
    [price, isSample],
  );

beforeAll(async () => {
  db = await startTestDb();
  await db.applyMigrations({ upTo: "020" });

  const customer = (await createUser(db)).id;
  vA = await createVehicle(db, { brand: "Toyota", model: "Thumb-A", pricePerDay: 60000 });
  vB = await createVehicle(db, { brand: "Toyota", model: "Thumb-B", pricePerDay: 61000 });
  vC = await createVehicle(db, { brand: "Toyota", model: "Thumb-C", pricePerDay: 62000 });

  // 020's check passes a live vehicle with a NULL rate (FALSE OR NULL is not FALSE).
  const gap = await db.query<{ id: string }>(
    `INSERT INTO vehicles (brand, model, year, type, passengers, transmission, price_per_day, is_sample)
     VALUES ('Toyota', 'No-Rate', 2023, 'sedan', 4, 'automatic', NULL, false) RETURNING id::text`,
  );
  vNull = gap.rows[0].id;

  await addImage("jpg", vA, `${C}/6/6b/2022_Lexus_ES_1.jpg`, 0, { primary: true, view: "front_exterior" });
  await addImage("png", vA, `${C}/3/3b/2021_Toyota_Land_Cruiser_300_%28Russia%29_rear_view.png`, 1);
  await addImage("svg", vA, `${C}/8/84/Example.svg`, 2);
  await addImage("tif", vA, `${C}/a/a7/1920%27s_Car_Jacksonville.tif`, 3);
  await addImage("utm", vA, `${C}/7/76/2024_Tesla_Model_S_%2899028%29.jpg?utm_source=commons.wikimedia.org`, 4);
  await addImage("pdf", vA, `${C}/8/87/Car_parking_windows.pdf`, 5);
  await addImage("thumb", vA, `${C}/thumb/1/11/Done.jpg/1280px-Done.jpg`, 6);
  await addImage("supabaseUrl", vA, `${SUPABASE}/storage/v1/object/public/vehicle-images/a.jpg`, 7);
  await addImage("storagePath", vA, "vehicles/a/side.jpg", 8);
  await addImage("unsafe", vA, `${C}/a/ab/My car.jpg`, 9);
  await addImage("otherWiki", vA, "https://upload.wikimedia.org/wikipedia/en/a/ab/Local.jpg", 10);

  await addImage("bOriginal", vB, `${C}/2/22/Dup.jpg`, 0, { primary: true });
  await addImage("bThumb", vB, `${C}/thumb/2/22/Dup.jpg/1280px-Dup.jpg`, 3, { view: "rear_exterior", attribution: ATTR_Y });

  await addImage("cOther", vC, `${C}/c/c8/Other.jpg`, 0);
  await addImage("cUtm", vC, `${C}/c/c7/Same.jpg?utm_source=x`, 1, { view: "side_profile", attribution: ATTR_Y });
  await addImage("cPrimary", vC, `${C}/c/c7/Same.jpg`, 2, { primary: true });

  await createBooking(db, { customerId: customer, vehicleId: vA, status: "confirmed" });
  await createBooking(db, {
    customerId: customer,
    vehicleId: vNull,
    pickupAt: "2030-02-10T09:00:00+01:00",
    returnAt: "2030-02-12T18:00:00+01:00",
  });

  vehiclesBefore = await snapshot("vehicles");
  bookingsBefore = await snapshot("bookings");
  imagesBefore = await snapshot("vehicle_images");
  auditBefore = (await db.query<{ n: number }>("SELECT count(*)::int AS n FROM audit_logs")).rows[0].n;

  applied021 = await db.applyMigrations();
}, 240_000);

afterAll(async () => {
  await stopTestDb(db);
});

describe("021 applies after 020", () => {
  it("is the only migration after 020 and applies cleanly", () => {
    expect(applied021).toEqual(["021_wikimedia_thumbnails.sql"]);
  });
});

describe("Wikimedia originals -> thumbnails", () => {
  it("rewrites every convertible original to exactly the resolver's output", async () => {
    for (const key of ["jpg", "png", "svg", "tif", "utm", "cOther"]) {
      const row = await imageRow(img[key].id);
      expect(row.image_url, key).toBe(resolved(img[key].url));
      expect(row.image_url, key).toMatch(/^https:\/\/upload\.wikimedia\.org\/wikipedia\/commons\/thumb\//);
    }
    expect((await imageRow(img.jpg.id)).image_url).toBe(`${C}/thumb/6/6b/2022_Lexus_ES_1.jpg/1280px-2022_Lexus_ES_1.jpg`);
    expect((await imageRow(img.svg.id)).image_url).toBe(`${C}/thumb/8/84/Example.svg/1280px-Example.svg.png`);
    expect((await imageRow(img.tif.id)).image_url).toBe(
      `${C}/thumb/a/a7/1920%27s_Car_Jacksonville.tif/lossy-page1-1280px-1920%27s_Car_Jacksonville.tif.jpg`,
    );
    expect((await imageRow(img.utm.id)).image_url).toBe(
      `${C}/thumb/7/76/2024_Tesla_Model_S_%2899028%29.jpg/1280px-2024_Tesla_Model_S_%2899028%29.jpg`,
    );
  });

  it("keeps the rest of a rewritten row (primary flag, order, view)", async () => {
    expect(await imageRow(img.jpg.id)).toMatchObject({ is_primary: true, display_order: 0, image_view: "front_exterior" });
  });

  it("leaves thumbnails, other formats, other hosts, storage paths and other wikis unchanged", async () => {
    for (const key of ["pdf", "thumb", "supabaseUrl", "storagePath", "otherWiki"]) {
      expect((await imageRow(img[key].id)).image_url, key).toBe(img[key].url);
    }
  });

  it("leaves a file segment with URL-unsafe characters for the resolver to rewrite at render time", async () => {
    const row = await imageRow(img.unsafe.id);
    expect(row.image_url).toBe(img.unsafe.url);
    expect(resolved(row.image_url)).toBe(`${C}/thumb/a/ab/My%20car.jpg/1280px-My%20car.jpg`);
  });

  it("rewrites the 020 sample catalogue to the thumbnail URLs in sample-data.ts", async () => {
    const r = await db.query<{ sample_key: string; display_order: number; image_url: string; attribution: Row }>(
      `SELECT v.sample_key, vi.display_order, vi.image_url, vi.attribution
       FROM vehicle_images vi JOIN vehicles v ON v.id = vi.vehicle_id
       WHERE v.sample_key IS NOT NULL ORDER BY v.sample_key, vi.display_order`,
    );
    const expected = SAMPLE_VEHICLES.flatMap((s) =>
      s.images.map((im, i) => ({ sample_key: s.sampleKey, display_order: i, image_url: im.url, sourceUrl: im.attribution.sourceUrl })),
    ).sort((a, b) => a.sample_key.localeCompare(b.sample_key) || a.display_order - b.display_order);
    expect(r.rows.map((x) => ({ sample_key: x.sample_key, display_order: x.display_order, image_url: x.image_url, sourceUrl: x.attribution.sourceUrl }))).toEqual(expected);
    for (const x of r.rows) expect(resolved(x.image_url)).toBe(x.image_url);
  });

  it("merges an original into the thumbnail already stored for it, keeping the primary row and the attribution", async () => {
    const rows = await db.query<{ id: string; image_url: string; is_primary: boolean; image_view: string | null; attribution: Row | null }>(
      "SELECT id::text, image_url, is_primary, image_view, attribution FROM vehicle_images WHERE vehicle_id = $1",
      [vB],
    );
    expect(rows.rows).toEqual([
      {
        id: img.bOriginal.id,
        image_url: `${C}/thumb/2/22/Dup.jpg/1280px-Dup.jpg`,
        is_primary: true,
        image_view: "rear_exterior",
        attribution: ATTR_Y,
      },
    ]);
  });

  it("collapses two originals that map to one thumbnail into the primary row", async () => {
    const rows = await db.query<{ id: string; image_url: string; is_primary: boolean; image_view: string | null; attribution: Row | null }>(
      "SELECT id::text, image_url, is_primary, image_view, attribution FROM vehicle_images WHERE vehicle_id = $1 ORDER BY display_order",
      [vC],
    );
    expect(rows.rows).toEqual([
      { id: img.cOther.id, image_url: `${C}/thumb/c/c8/Other.jpg/1280px-Other.jpg`, is_primary: false, image_view: null, attribution: null },
      { id: img.cPrimary.id, image_url: `${C}/thumb/c/c7/Same.jpg/1280px-Same.jpg`, is_primary: true, image_view: "side_profile", attribution: ATTR_Y },
    ]);
  });

  it("keeps the 020 indexes satisfied: one primary per vehicle, no duplicate URL per vehicle", async () => {
    const dupPrimary = await db.query("SELECT vehicle_id FROM vehicle_images WHERE is_primary GROUP BY vehicle_id HAVING count(*) > 1");
    const dupUrl = await db.query("SELECT vehicle_id FROM vehicle_images GROUP BY vehicle_id, image_url HAVING count(*) > 1");
    expect(dupPrimary.rowCount).toBe(0);
    expect(dupUrl.rowCount).toBe(0);
    const idx = await db.query<{ indexname: string }>(
      "SELECT indexname FROM pg_indexes WHERE tablename = 'vehicle_images' AND indexname IN ('uniq_primary_image', 'uniq_vehicle_image_url') ORDER BY 1",
    );
    expect(idx.rows.map((x) => x.indexname)).toEqual(["uniq_primary_image", "uniq_vehicle_image_url"]);
  });

  it("only deletes the merged duplicates; every other image row survives", async () => {
    const after = await snapshot("vehicle_images");
    const missing = [...imagesBefore.keys()].filter((id) => !after.has(id));
    expect(missing.sort()).toEqual([img.bThumb.id, img.cUtm.id].sort());
    expect(after.size).toBe(imagesBefore.size - 2);
  });
});

describe("price check", () => {
  it("returns a live vehicle without a rate to sample listing and audits it", async () => {
    const v = await db.query<{ is_sample: boolean; price: string | null }>(
      "SELECT is_sample, price_per_day::text AS price FROM vehicles WHERE id = $1",
      [vNull],
    );
    expect(v.rows[0]).toEqual({ is_sample: true, price: null });
    const a = await db.query<{ actor_id: string | null; actor_roles: string[]; action_type: string; changes: Row }>(
      "SELECT actor_id::text, actor_roles, action_type, changes FROM audit_logs WHERE resource_type = 'vehicles' AND resource_id = $1",
      [vNull],
    );
    expect(a.rows).toHaveLength(1);
    expect(a.rows[0]).toMatchObject({ actor_id: null, actor_roles: ["system"], action_type: "update" });
    expect(a.rows[0].changes.isSample).toEqual({ old: false, new: true });
  });

  it("replaces 020's check with one that requires a positive rate for live vehicles", async () => {
    const r = await db.query<{ conname: string; def: string }>(
      `SELECT conname, pg_get_constraintdef(oid) AS def FROM pg_constraint
       WHERE conrelid = 'vehicles'::regclass AND contype = 'c' AND pg_get_constraintdef(oid) ILIKE '%price_per_day%'`,
    );
    expect(r.rows).toHaveLength(1);
    expect(r.rows[0].conname).toBe("vehicles_price_chk");
    expect(r.rows[0].def).toMatch(/is_sample OR \(\(price_per_day IS NOT NULL\) AND \(price_per_day > \(?0/);
  });

  it("rejects a live vehicle with a NULL or non-positive rate and accepts samples without a rate", async () => {
    expect(await insertVehicle(null, false)).toEqual({ ok: false, code: "23514", constraint: "vehicles_price_chk" });
    expect(await insertVehicle(0, false)).toEqual({ ok: false, code: "23514", constraint: "vehicles_price_chk" });
    expect(await insertVehicle(-5, false)).toEqual({ ok: false, code: "23514", constraint: "vehicles_price_chk" });
    expect(await insertVehicle(null, true)).toEqual({ ok: true });
    expect(await insertVehicle(45000, false)).toEqual({ ok: true });
  });

  it("rejects flipping a sample to live without setting a rate", async () => {
    const sample = await db.query<{ id: string }>("SELECT id::text FROM vehicles WHERE is_sample AND price_per_day IS NULL LIMIT 1");
    expect(await probe("UPDATE vehicles SET is_sample = false WHERE id = $1", [sample.rows[0].id])).toEqual({
      ok: false,
      code: "23514",
      constraint: "vehicles_price_chk",
    });
    expect(await probe("UPDATE vehicles SET is_sample = false, price_per_day = 45000 WHERE id = $1", [sample.rows[0].id])).toEqual({ ok: true });
  });
});

describe("pre-existing data", () => {
  it("leaves every vehicle row unchanged except the no-rate vehicle's is_sample flag", async () => {
    const after = await snapshot("vehicles");
    expect([...after.keys()].sort()).toEqual([...vehiclesBefore.keys()].sort());
    const problems: string[] = [];
    for (const [id, before] of vehiclesBefore) {
      const want = id === vNull ? { ...before, is_sample: true } : before;
      for (const key of Object.keys(want)) {
        if (key === "updated_at") continue;
        if (!isDeepStrictEqual(after.get(id)![key], want[key])) problems.push(`${id}.${key}`);
      }
    }
    expect(problems).toEqual([]);
  });

  it("leaves every booking unchanged, including the no-rate vehicle's booking", async () => {
    const after = await snapshot("bookings");
    expect(after.size).toBe(bookingsBefore.size);
    for (const [id, before] of bookingsBefore) expect(after.get(id), id).toEqual(before);
  });

  it("adds exactly one audit row (the no-rate vehicle)", async () => {
    const n = (await db.query<{ n: number }>("SELECT count(*)::int AS n FROM audit_logs")).rows[0].n;
    expect(n).toBe(auditBefore + 1);
  });
});

describe("idempotence", () => {
  it("a second run changes no vehicle, image, booking or audit row", async () => {
    const before = {
      vehicles: await snapshot("vehicles"),
      images: await snapshot("vehicle_images"),
      bookings: await snapshot("bookings"),
      audit: (await db.query<{ n: number }>("SELECT count(*)::int AS n FROM audit_logs")).rows[0].n,
    };
    await db.query(fs.readFileSync(MIGRATION_021, "utf8"));
    expect(await snapshot("vehicles")).toEqual(before.vehicles);
    expect(await snapshot("vehicle_images")).toEqual(before.images);
    expect(await snapshot("bookings")).toEqual(before.bookings);
    expect((await db.query<{ n: number }>("SELECT count(*)::int AS n FROM audit_logs")).rows[0].n).toBe(before.audit);
    const chk = await db.query("SELECT 1 FROM pg_constraint WHERE conrelid = 'vehicles'::regclass AND conname = 'vehicles_price_chk'");
    expect(chk.rowCount).toBe(1);
  });
});
