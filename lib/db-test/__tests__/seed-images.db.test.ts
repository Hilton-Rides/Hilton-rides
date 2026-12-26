/**
 * Local seed (supabase/seed.sql) is consistent with migrations 020 and 021
 * (premium-redesign task 14.6): no broken /images/vehicles/ rows, image URLs
 * are the Wikimedia thumbnails the resolver produces, and the sample
 * catalogue survives seeding.
 *
 * **Validates: Requirements 11.7, 12.2, 13.8**
 *
 * Runs on this file's own embedded PostgreSQL cluster: every migration, then
 * the seed twice. No hosted Supabase project is touched.
 */
import fs from "node:fs";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { resolveImageRef } from "@/lib/images/resolver";
import { startTestDb, stopTestDb, type TestDb } from "../index";

const MIGRATIONS = path.resolve(__dirname, "../../../supabase/migrations");
const SEED = path.resolve(__dirname, "../../../supabase/seed.sql");
const read = (file: string) => fs.readFileSync(file, "utf8");

const S_CLASS = "20000000-0000-0000-0000-000000000001";
const RANGE_ROVER = "20000000-0000-0000-0000-000000000003";

/**
 * auth columns and tables the seed writes that the harness shim (which
 * models only what migrations need) does not define.
 */
const SEED_AUTH_SHIM = `
ALTER TABLE auth.users
  ADD COLUMN IF NOT EXISTS confirmation_token varchar(255),
  ADD COLUMN IF NOT EXISTS recovery_token varchar(255),
  ADD COLUMN IF NOT EXISTS email_change varchar(255),
  ADD COLUMN IF NOT EXISTS email_change_token_new varchar(255);
CREATE TABLE IF NOT EXISTS auth.identities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider_id text NOT NULL,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  identity_data jsonb NOT NULL,
  provider text NOT NULL,
  last_sign_in_at timestamptz,
  created_at timestamptz,
  updated_at timestamptz
);
`;

type ImageRow = {
  vehicle_id: string;
  image_url: string;
  is_primary: boolean;
  image_view: string | null;
  attribution: Record<string, unknown> | null;
};

let db: TestDb;
let sampleIdsBefore: string[];

async function images(): Promise<ImageRow[]> {
  const r = await db.query<ImageRow>(
    `SELECT vehicle_id::text, image_url, is_primary, image_view, attribution
     FROM vehicle_images ORDER BY vehicle_id, display_order, image_url`,
  );
  return r.rows;
}

async function sampleIds(): Promise<string[]> {
  const r = await db.query<{ id: string }>(
    "SELECT id::text FROM vehicles WHERE is_sample ORDER BY id",
  );
  return r.rows.map((x) => x.id);
}

beforeAll(async () => {
  db = await startTestDb();
  await db.applyMigrations();
  await db.query(SEED_AUTH_SHIM);
  sampleIdsBefore = await sampleIds();
  await db.query(read(SEED));
});

afterAll(async () => {
  await stopTestDb(db);
});

describe("seed.sql vehicle images", () => {
  it("leaves no row pointing at the missing /images/vehicles/ files", async () => {
    const rows = await images();
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.filter((r) => /^\/?images\/vehicles\//.test(r.image_url))).toEqual([]);
  });

  it("stores only Wikimedia thumbnails the resolver would not rewrite", async () => {
    for (const row of await images()) {
      expect(row.image_url).toMatch(/^https:\/\/upload\.wikimedia\.org\/wikipedia\/commons\/thumb\//);
      expect(resolveImageRef(row.image_url, { supabaseUrl: "https://abc.supabase.co" })?.url).toBe(
        row.image_url,
      );
    }
  });

  it("gives the S-Class and Range Rover the matching catalogue images with one primary", async () => {
    const rows = await images();
    for (const [vehicleId, sampleKey] of [
      [S_CLASS, "mercedes-benz-s-class-w223-s350d"],
      [RANGE_ROVER, "range-rover-l460-swb-p530"],
    ] as const) {
      const own = rows.filter((r) => r.vehicle_id === vehicleId);
      const sample = await db.query<{ image_url: string }>(
        `SELECT vi.image_url FROM vehicle_images vi JOIN vehicles v ON v.id = vi.vehicle_id
         WHERE v.sample_key = $1 ORDER BY vi.display_order`,
        [sampleKey],
      );
      expect(own.length).toBeGreaterThan(0);
      expect(own.map((r) => r.image_url)).toEqual(sample.rows.map((r) => r.image_url));
      expect(own.filter((r) => r.is_primary)).toHaveLength(1);
      for (const r of own) {
        expect(r.image_view).not.toBeNull();
        expect(r.attribution).toEqual(
          expect.objectContaining({ author: expect.any(String), sourceUrl: expect.any(String) }),
        );
      }
    }
  });

  it("leaves demo vehicles without a catalogue match on the placeholder (no rows)", async () => {
    const r = await db.query<{ n: number }>(
      `SELECT count(*)::int AS n FROM vehicle_images
       WHERE vehicle_id::text LIKE '20000000-%' AND vehicle_id NOT IN ($1, $2)`,
      [S_CLASS, RANGE_ROVER],
    );
    expect(r.rows[0].n).toBe(0);
  });

  it("keeps the sample catalogue seeded by migration 020", async () => {
    expect(sampleIdsBefore.length).toBeGreaterThan(0);
    expect(await sampleIds()).toEqual(sampleIdsBefore);
  });
});

describe("re-running", () => {
  it("is stable: seeding again, then re-running 021, changes no image rows", async () => {
    await db.query(read(SEED));
    const afterSecondSeed = (await images()).map(({ vehicle_id, image_url, is_primary }) => ({
      vehicle_id,
      image_url,
      is_primary,
    }));
    await db.query(read(path.join(MIGRATIONS, "021_wikimedia_thumbnails.sql")));
    const afterRerun = (await images()).map(({ vehicle_id, image_url, is_primary }) => ({
      vehicle_id,
      image_url,
      is_primary,
    }));
    expect(afterRerun).toEqual(afterSecondSeed);
    expect(await sampleIds()).toEqual(sampleIdsBefore);
  });
});
