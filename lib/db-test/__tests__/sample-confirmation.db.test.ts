/**
 * Sample -> live confirmation at the database (premium-redesign task 10.4).
 * **Validates: Requirements 13.9**
 *
 * Runs the statements `confirmSampleVehicle` issues through PostgREST (the
 * conditional UPDATE and the audit insert) as real user sessions under RLS,
 * after all migrations including 020.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createUser, startTestDb, stopTestDb, type TestDb } from "../index";

const CONFIRM_SQL = `UPDATE vehicles SET price_per_day = $1, is_sample = false
                     WHERE id = $2 AND is_sample
                     RETURNING id, is_sample, price_per_day::text`;

let db: TestDb;
let fleetManager: string;
let bookingManager: string;

async function vehicleState(id: string) {
  const r = await db.query("SELECT is_sample, price_per_day::text AS price FROM vehicles WHERE id = $1", [id]);
  return r.rows[0];
}

let taken = 0;
/** A different untouched sample per test. */
async function takeSample(): Promise<string> {
  const r = await db.query(
    "SELECT id::text FROM vehicles WHERE is_sample AND price_per_day IS NULL ORDER BY sample_key LIMIT 1 OFFSET $1",
    [taken++],
  );
  if (!r.rows[0]) throw new Error("No sample vehicle left in the 020 catalogue");
  return r.rows[0].id;
}

beforeAll(async () => {
  db = await startTestDb();
  await db.applyMigrations();
  fleetManager = (await createUser(db, { roles: ["Fleet_Manager"] })).id;
  bookingManager = (await createUser(db, { roles: ["Booking_Manager"] })).id;
});

afterAll(async () => {
  await stopTestDb(db);
});

describe("confirming a Sample_Vehicle", () => {
  it("a vehicles.update holder sets the rate and live flag together and records the audit entry", async () => {
    const id = await takeSample();

    const result = await db.asUser(fleetManager, async (s) => {
      const updated = await s.attempt(CONFIRM_SQL, [45000, id]);
      const audit = await s.attempt(
        `INSERT INTO audit_logs (actor_id, actor_roles, action_type, resource_type, resource_id, changes)
         VALUES ($1, '["Fleet_Manager"]'::jsonb, 'update', 'vehicles', $2, $3::jsonb)`,
        [fleetManager, id, JSON.stringify({ isSample: { old: true, new: false }, pricePerDay: { old: null, new: 45000 } })],
      );
      return { updated, audit };
    });

    expect(result.updated.ok, result.updated.message).toBe(true);
    expect(result.updated.rows).toEqual([{ id, is_sample: false, price_per_day: "45000.00" }]);
    expect(result.audit.ok, result.audit.message).toBe(true);
    expect(await vehicleState(id)).toEqual({ is_sample: false, price: "45000.00" });

    const logged = await db.query(
      "SELECT actor_id::text, action_type, changes FROM audit_logs WHERE resource_type = 'vehicles' AND resource_id = $1",
      [id],
    );
    expect(logged.rows).toEqual([
      {
        actor_id: fleetManager,
        action_type: "update",
        changes: { isSample: { old: true, new: false }, pricePerDay: { old: null, new: 45000 } },
      },
    ]);
  });

  it("a second confirmation of the same vehicle changes nothing", async () => {
    const id = await takeSample();
    await db.asUser(fleetManager, (s) => s.query(CONFIRM_SQL, [45000, id]));

    const again = await db.asUser(fleetManager, (s) => s.attempt(CONFIRM_SQL, [99000, id]));

    expect(again.ok, again.message).toBe(true);
    expect(again.rowCount).toBe(0);
    expect(await vehicleState(id)).toEqual({ is_sample: false, price: "45000.00" });
  });

  it("staff without vehicles.update cannot confirm a sample", async () => {
    const id = await takeSample();

    const res = await db.asUser(bookingManager, (s) => s.attempt(CONFIRM_SQL, [45000, id]));

    if (res.ok) expect(res.rowCount).toBe(0);
    else expect(res.code).toBe("42501");
    expect(await vehicleState(id)).toEqual({ is_sample: true, price: null });
  });
});
