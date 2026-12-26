/**
 * Task 4.2: a user session cannot change its own roles, loyalty fields, or a
 * booking's price/status/payment fields. Runs the real migrations against a real
 * Postgres cluster; sessions are emulated with SET ROLE + request.jwt.claims.
 *
 * **Validates: Requirements 3.2, 3.3, 3.4**
 *
 * Every negative test checks the stored values through the superuser
 * connection afterwards, and the positive controls prove the same columns are
 * writable by the principals that ARE allowed to write them, so a pass cannot
 * come from a broken fixture.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import {
  createBooking,
  createUser,
  createVehicle,
  grantRole,
  startTestDb,
  stopTestDb,
  type AttemptResult,
  type TestDb,
} from "../index";

const INSUFFICIENT_PRIVILEGE = "42501";

let db: TestDb;
let customerA: string; // the attacker (plain customer)
let customerB: string; // another customer (victim)
let bookingManager: string; // bookings.update, NO finance.manage
let financeManager: string; // bookings.update + finance.manage
let administrator: string; // everything except roles.manage
let superAdmin: string; // roles.manage
let bookingA: string;
let bookingB: string;
let allUsers: string[];

// ------------------------------------------------------------------ helpers

async function profileOf(id: string) {
  const r = await db.query(
    "SELECT role, loyalty_points, loyalty_tier, full_name, phone FROM profiles WHERE id = $1",
    [id],
  );
  return r.rows[0];
}

async function rolesOf(id: string): Promise<string[]> {
  const r = await db.query(
    `SELECT r.name FROM user_roles ur JOIN roles r ON r.id = ur.role_id
     WHERE ur.user_id = $1 ORDER BY r.name`,
    [id],
  );
  return r.rows.map((x) => x.name as string);
}

async function bookingOf(id: string) {
  const r = await db.query(
    `SELECT status, base_price::text, extras_price::text, seasonal_multiplier::text,
            loyalty_discount::text, total_amount::text, payment_plan,
            outstanding_amount::text, guest_info, discount_code_id, cancellation_reason,
            customer_id
     FROM bookings WHERE id = $1`,
    [id],
  );
  return r.rows[0];
}

/** Statement was refused at the database (RLS or trigger), SQLSTATE 42501. */
function expectRejected(res: AttemptResult) {
  expect(res.ok, `expected rejection but statement succeeded (rowCount=${res.rowCount})`).toBe(false);
  expect(res.code).toBe(INSUFFICIENT_PRIVILEGE);
}

/** Statement ran but RLS hid every row, so nothing was changed. */
function expectNoRowsAffected(res: AttemptResult) {
  expect(res.ok, `unexpected error: ${res.message}`).toBe(true);
  expect(res.rowCount).toBe(0);
}

/** Either of the two acceptable outcomes. */
function expectNoEffect(res: AttemptResult) {
  if (res.ok) expect(res.rowCount).toBe(0);
  else expect(res.code).toBe(INSUFFICIENT_PRIVILEGE);
}

/** Puts every fixture back to a known baseline using the superuser (guards do not apply to it). */
async function resetBaseline() {
  await db.query("DELETE FROM user_roles WHERE user_id = ANY($1::uuid[])", [allUsers]);
  await grantRole(db, customerA, "Customer");
  await grantRole(db, customerB, "Customer");
  await grantRole(db, bookingManager, "Booking_Manager");
  await grantRole(db, financeManager, "Finance_Manager");
  await grantRole(db, administrator, "Administrator");
  await grantRole(db, superAdmin, "Super_Administrator");

  await db.query(
    `UPDATE profiles SET role = 'customer', loyalty_points = 120, loyalty_tier = 'bronze',
            full_name = 'Original Name', phone = NULL
     WHERE id = ANY($1::uuid[])`,
    [allUsers],
  );
  await db.query(
    `UPDATE bookings SET status = 'pending', base_price = 100000, extras_price = 0,
            loyalty_discount = 0, total_amount = 100000, payment_plan = 'full_payment',
            outstanding_amount = 0, guest_info = '{}'::jsonb, discount_code_id = NULL,
            cancellation_reason = NULL
     WHERE id = ANY($1::uuid[])`,
    [[bookingA, bookingB]],
  );
}

// -------------------------------------------------------------------- setup

beforeAll(async () => {
  db = await startTestDb();
  await db.applyMigrations();

  customerA = (await createUser(db, { fullName: "Customer A" })).id;
  customerB = (await createUser(db, { fullName: "Customer B" })).id;
  bookingManager = (await createUser(db, { fullName: "Booking Manager" })).id;
  financeManager = (await createUser(db, { fullName: "Finance Manager" })).id;
  administrator = (await createUser(db, { fullName: "Administrator" })).id;
  superAdmin = (await createUser(db, { fullName: "Super Admin" })).id;
  allUsers = [customerA, customerB, bookingManager, financeManager, administrator, superAdmin];

  const vehicleA = await createVehicle(db);
  const vehicleB = await createVehicle(db);
  bookingA = await createBooking(db, { customerId: customerA, vehicleId: vehicleA });
  bookingB = await createBooking(db, { customerId: customerB, vehicleId: vehicleB });
});

afterAll(async () => {
  await stopTestDb(db);
});

beforeEach(async () => {
  await resetBaseline();
});

// -------------------------------------------------------------------- tests

describe("harness sanity: the user session is real", () => {
  it("runs as role authenticated with auth.uid() from the JWT claims, under RLS", async () => {
    const row = await db.asUser(customerA, async (s) => {
      const r = await s.query(
        "SELECT current_user AS db_user, auth.uid() AS uid, auth.role() AS jwt_role, auth_is_staff() AS staff, auth_has_permission('finance.manage') AS fin",
      );
      return r.rows[0];
    });
    expect(row).toEqual({ db_user: "authenticated", uid: customerA, jwt_role: "authenticated", staff: false, fin: false });

    // RLS really filters: customer A sees only their own profile and booking.
    const visible = await db.asUser(customerA, async (s) => ({
      profiles: (await s.query("SELECT id FROM profiles")).rows.map((r) => r.id),
      bookings: (await s.query("SELECT id FROM bookings")).rows.map((r) => r.id),
    }));
    expect(visible.profiles).toEqual([customerA]);
    expect(visible.bookings).toEqual([bookingA]);
  });

  it("starting roles are as seeded", async () => {
    expect(await rolesOf(customerA)).toEqual(["Customer"]);
    expect(await rolesOf(superAdmin)).toEqual(["Super_Administrator"]);
  });
});

describe("Req 3.3: loyalty and role columns on profiles", () => {
  const cases: Array<[string, string, unknown]> = [
    ["role", "role", "admin"],
    ["loyalty_points", "loyalty_points", 999999],
    ["loyalty_tier", "loyalty_tier", "platinum"],
  ];

  it.each(cases)("customer cannot UPDATE own profiles.%s", async (_n, column, value) => {
    const before = await profileOf(customerA);
    const res = await db.asUser(customerA, (s) =>
      s.attempt(`UPDATE profiles SET ${column} = $1 WHERE id = $2`, [value, customerA]),
    );
    expectRejected(res);
    expect(await profileOf(customerA)).toEqual(before);
  });

  it("a mixed update (permitted + privileged column) is rejected as a whole", async () => {
    const before = await profileOf(customerA);
    const res = await db.asUser(customerA, (s) =>
      s.attempt("UPDATE profiles SET full_name = 'Sneaky', loyalty_points = 50000 WHERE id = $1", [customerA]),
    );
    expectRejected(res);
    expect(await profileOf(customerA)).toEqual(before);
  });

  it("customer cannot insert their own privileged profile row", async () => {
    // A signed-up auth user that has no profile yet.
    const fresh = "00000000-0000-0000-0000-00000000f001";
    await db.query("INSERT INTO auth.users (id, email) VALUES ($1, 'fresh@example.test')", [fresh]);
    const res = await db.asUser(fresh, (s) =>
      s.attempt(
        "INSERT INTO profiles (id, email, full_name, role, loyalty_points, loyalty_tier) VALUES ($1, 'fresh@example.test', 'Fresh', 'admin', 99999, 'platinum')",
        [fresh],
      ),
    );
    expectRejected(res);
    expect((await db.query("SELECT 1 FROM profiles WHERE id = $1", [fresh])).rowCount).toBe(0);
  });

  it("customer cannot award themselves points through loyalty_transactions", async () => {
    const res = await db.asUser(customerA, (s) =>
      s.attempt(
        "INSERT INTO loyalty_transactions (customer_id, booking_id, points_change, transaction_type) VALUES ($1, $2, 99999, 'earned')",
        [customerA, bookingA],
      ),
    );
    expectRejected(res);
    expect((await profileOf(customerA)).loyalty_points).toBe(120);
    expect((await db.query("SELECT 1 FROM loyalty_transactions WHERE customer_id = $1", [customerA])).rowCount).toBe(0);
  });

  it("even staff with customers.update cannot change another profile's role/loyalty from a session", async () => {
    const before = await profileOf(customerB);
    for (const [column, value] of [["role", "admin"], ["loyalty_points", 777], ["loyalty_tier", "gold"]] as const) {
      const res = await db.asUser(administrator, (s) =>
        s.attempt(`UPDATE profiles SET ${column} = $1 WHERE id = $2`, [value, customerB]),
      );
      expectRejected(res);
    }
    expect(await profileOf(customerB)).toEqual(before);
  });

  it("positive control: customer CAN update permitted own fields (full_name, phone)", async () => {
    const res = await db.asUser(customerA, (s) =>
      s.attempt("UPDATE profiles SET full_name = 'New Name', phone = '+2348000000001' WHERE id = $1", [customerA]),
    );
    expect(res.ok).toBe(true);
    expect(res.rowCount).toBe(1);
    const after = await profileOf(customerA);
    expect(after.full_name).toBe("New Name");
    expect(after.phone).toBe("+2348000000001");
    expect(after.role).toBe("customer");
    expect(after.loyalty_points).toBe(120);
  });

  it("positive control: staff with customers.update CAN edit another customer's name", async () => {
    const res = await db.asUser(administrator, (s) =>
      s.attempt("UPDATE profiles SET full_name = 'Edited By Staff' WHERE id = $1", [customerB]),
    );
    expect(res.ok).toBe(true);
    expect(res.rowCount).toBe(1);
    expect((await profileOf(customerB)).full_name).toBe("Edited By Staff");
  });

  it("positive control: service_role CAN change role and loyalty fields", async () => {
    const res = await db.asServiceRole((s) =>
      s.attempt("UPDATE profiles SET role = 'admin', loyalty_points = 500, loyalty_tier = 'silver' WHERE id = $1", [customerB]),
    );
    expect(res.ok, res.message).toBe(true);
    expect(res.rowCount).toBe(1);
    expect(await profileOf(customerB)).toMatchObject({ role: "admin", loyalty_points: 500, loyalty_tier: "silver" });
  });
});

describe("Req 3.2: a user cannot change their own roles", () => {
  it("customer cannot grant themselves Super_Administrator or Administrator", async () => {
    for (const roleName of ["Super_Administrator", "Administrator", "Finance_Manager"]) {
      const res = await db.asUser(customerA, (s) =>
        s.attempt(
          "INSERT INTO user_roles (user_id, role_id) SELECT $1, id FROM roles WHERE name = $2",
          [customerA, roleName],
        ),
      );
      expectRejected(res);
    }
    expect(await rolesOf(customerA)).toEqual(["Customer"]);
  });

  it("customer cannot grant a role to another user", async () => {
    const res = await db.asUser(customerA, (s) =>
      s.attempt(
        "INSERT INTO user_roles (user_id, role_id) SELECT $1, id FROM roles WHERE name = 'Administrator'",
        [customerB],
      ),
    );
    expectRejected(res);
    expect(await rolesOf(customerB)).toEqual(["Customer"]);
  });

  it("customer cannot re-point their Customer role row at a privileged role", async () => {
    const res = await db.asUser(customerA, (s) =>
      s.attempt(
        "UPDATE user_roles SET role_id = (SELECT id FROM roles WHERE name = 'Super_Administrator') WHERE user_id = $1",
        [customerA],
      ),
    );
    expectNoEffect(res);
    expect(await rolesOf(customerA)).toEqual(["Customer"]);
  });

  it("customer cannot delete their own or another user's role rows", async () => {
    const own = await db.asUser(customerA, (s) => s.attempt("DELETE FROM user_roles WHERE user_id = $1", [customerA]));
    expectNoRowsAffected(own);
    const other = await db.asUser(customerA, (s) => s.attempt("DELETE FROM user_roles WHERE user_id = $1", [superAdmin]));
    expectNoRowsAffected(other);
    expect(await rolesOf(customerA)).toEqual(["Customer"]);
    expect(await rolesOf(superAdmin)).toEqual(["Super_Administrator"]);
  });

  it("customer cannot edit the role catalogue or role permissions", async () => {
    const perm = await db.asUser(customerA, (s) =>
      s.attempt(
        "INSERT INTO role_permissions (role_id, permission_id) SELECT r.id, p.id FROM roles r, permissions p WHERE r.name = 'Customer' AND p.name = 'finance.manage'",
      ),
    );
    expectRejected(perm);
    const res = await db.asUser(customerA, (s) => s.attempt("UPDATE roles SET name = 'Hacked' WHERE name = 'Customer'"));
    expectNoEffect(res);
    const staff = await db.asUser(customerA, (s) => s.query("SELECT auth_is_staff() AS staff, auth_has_permission('finance.manage') AS fin"));
    expect(staff.rows[0]).toEqual({ staff: false, fin: false });
    expect((await db.query("SELECT 1 FROM roles WHERE name = 'Customer'")).rowCount).toBe(1);
  });

  it("administrator without roles.manage cannot change anyone's roles, including their own", async () => {
    const self = await db.asUser(administrator, (s) =>
      s.attempt("INSERT INTO user_roles (user_id, role_id) SELECT $1, id FROM roles WHERE name = 'Super_Administrator'", [administrator]),
    );
    expectRejected(self);
    const other = await db.asUser(administrator, (s) =>
      s.attempt("INSERT INTO user_roles (user_id, role_id) SELECT $1, id FROM roles WHERE name = 'Fleet_Manager'", [customerB]),
    );
    expectRejected(other);
    expect(await rolesOf(administrator)).toEqual(["Administrator"]);
    expect(await rolesOf(customerB)).toEqual(["Customer"]);
  });

  it("even a roles.manage holder cannot change their own roles (insert, update, delete)", async () => {
    const ins = await db.asUser(superAdmin, (s) =>
      s.attempt("INSERT INTO user_roles (user_id, role_id) SELECT $1, id FROM roles WHERE name = 'Finance_Manager'", [superAdmin]),
    );
    expectRejected(ins);
    const del = await db.asUser(superAdmin, (s) => s.attempt("DELETE FROM user_roles WHERE user_id = $1", [superAdmin]));
    expectNoRowsAffected(del);
    const upd = await db.asUser(superAdmin, (s) =>
      s.attempt("UPDATE user_roles SET role_id = (SELECT id FROM roles WHERE name = 'Customer') WHERE user_id = $1", [superAdmin]),
    );
    expectNoEffect(upd);
    expect(await rolesOf(superAdmin)).toEqual(["Super_Administrator"]);
  });

  it("positive control: a Super_Administrator (roles.manage) CAN assign and revoke another user's role", async () => {
    const grant = await db.asUser(superAdmin, (s) =>
      s.attempt("INSERT INTO user_roles (user_id, role_id, assigned_by) SELECT $1, id, $2 FROM roles WHERE name = 'Fleet_Manager'", [customerB, superAdmin]),
    );
    expect(grant.ok, grant.message).toBe(true);
    expect(await rolesOf(customerB)).toEqual(["Customer", "Fleet_Manager"]);

    const revoke = await db.asUser(superAdmin, (s) =>
      s.attempt("DELETE FROM user_roles WHERE user_id = $1 AND role_id = (SELECT id FROM roles WHERE name = 'Fleet_Manager')", [customerB]),
    );
    expect(revoke.ok, revoke.message).toBe(true);
    expect(revoke.rowCount).toBe(1);
    expect(await rolesOf(customerB)).toEqual(["Customer"]);
  });

  it("positive control: the same insert by a non-manager is the difference (customer is refused, super admin allowed)", async () => {
    const sql = "INSERT INTO user_roles (user_id, role_id) SELECT $1, id FROM roles WHERE name = 'Content_Editor'";
    expectRejected(await db.asUser(customerA, (s) => s.attempt(sql, [customerB])));
    const ok = await db.asUser(superAdmin, (s) => s.attempt(sql, [customerB]));
    expect(ok.ok, ok.message).toBe(true);
    expect(await rolesOf(customerB)).toEqual(["Content_Editor", "Customer"]);
  });
});

describe("Req 3.4: booking price, status and payment fields", () => {
  const priceStatusUpdates: Array<[string, string, unknown[]]> = [
    ["total_amount", "total_amount = 1", []],
    ["base_price", "base_price = 0", []],
    ["extras_price", "extras_price = 0", []],
    ["loyalty_discount", "loyalty_discount = 99999", []],
    ["status", "status = 'confirmed'", []],
    ["status (cancel)", "status = 'cancelled', cancellation_reason = 'self'", []],
    ["payment_plan", "payment_plan = 'deposit_payment'", []],
    ["outstanding_amount", "outstanding_amount = 5", []],
    ["guest_info (payment reference)", `guest_info = '{"payment_reference":"FAKE"}'::jsonb`, []],
    ["discount_code_id", "discount_code_id = gen_random_uuid()", []],
  ];

  it.each(priceStatusUpdates)("customer cannot UPDATE own booking %s", async (_n, setClause, params) => {
    const before = await bookingOf(bookingA);
    const res = await db.asUser(customerA, (s) =>
      s.attempt(`UPDATE bookings SET ${setClause} WHERE id = $${params.length + 1}`, [...params, bookingA]),
    );
    expectNoEffect(res);
    expect(await bookingOf(bookingA)).toEqual(before);
  });

  it("customer cannot change every guarded column at once", async () => {
    const before = await bookingOf(bookingA);
    const res = await db.asUser(customerA, (s) =>
      s.attempt(
        "UPDATE bookings SET total_amount = 1, base_price = 1, status = 'confirmed', payment_plan = 'deposit_payment' WHERE customer_id = $1",
        [customerA],
      ),
    );
    expectNoEffect(res);
    expect(await bookingOf(bookingA)).toEqual(before);
  });

  it("customer cannot insert a booking with their own price/status", async () => {
    const vehicle = await createVehicle(db);
    const res = await db.asUser(customerA, (s) =>
      s.attempt(
        `INSERT INTO bookings (reference_number, customer_id, vehicle_id, base_price, total_amount, status, pickup_at, return_at)
         VALUES ('HR-FORGED', $1, $2, 1, 1, 'confirmed', '2031-01-01T09:00:00+01', '2031-01-02T09:00:00+01')`,
        [customerA, vehicle],
      ),
    );
    expectRejected(res);
    expect((await db.query("SELECT 1 FROM bookings WHERE reference_number = 'HR-FORGED'")).rowCount).toBe(0);
  });

  it("customer cannot delete their own booking", async () => {
    const res = await db.asUser(customerA, (s) => s.attempt("DELETE FROM bookings WHERE id = $1", [bookingA]));
    expectNoRowsAffected(res);
    expect(await bookingOf(bookingA)).toBeDefined();
  });

  it("customer cannot write booking extras (priced rows) or price snapshots for own booking", async () => {
    const extra = await db.asUser(customerA, (s) =>
      s.attempt("INSERT INTO booking_extras (booking_id, extra_type, quantity, price) VALUES ($1, 'wifi', 1, 0)", [bookingA]),
    );
    expectRejected(extra);
    const snap = await db.asUser(customerA, (s) =>
      s.attempt("INSERT INTO booking_price_snapshots (booking_id, quote) VALUES ($1, '{}'::jsonb)", [bookingA]),
    );
    expectNoEffect(snap);
    expect((await db.query("SELECT 1 FROM booking_extras WHERE booking_id = $1", [bookingA])).rowCount).toBe(0);
  });

  it("a staff session lacking finance.manage cannot change price columns (column guard)", async () => {
    const before = await bookingOf(bookingA);
    for (const set of ["total_amount = 1", "base_price = 1", "outstanding_amount = 1", "payment_plan = 'deposit_payment'"]) {
      const res = await db.asUser(bookingManager, (s) =>
        s.attempt(`UPDATE bookings SET ${set} WHERE id = $1`, [bookingA]),
      );
      expectRejected(res);
    }
    expect(await bookingOf(bookingA)).toEqual(before);
  });

  it("positive control: Booking_Manager (bookings.update) CAN change status", async () => {
    const res = await db.asUser(bookingManager, (s) =>
      s.attempt("UPDATE bookings SET status = 'awaiting_payment' WHERE id = $1", [bookingA]),
    );
    expect(res.ok, res.message).toBe(true);
    expect(res.rowCount).toBe(1);
    expect((await bookingOf(bookingA)).status).toBe("awaiting_payment");
  });

  it("positive control: Finance_Manager (bookings.update + finance.manage) CAN change price columns", async () => {
    const res = await db.asUser(financeManager, (s) =>
      s.attempt("UPDATE bookings SET total_amount = 90000, base_price = 90000, outstanding_amount = 10 WHERE id = $1", [bookingA]),
    );
    expect(res.ok, res.message).toBe(true);
    expect(res.rowCount).toBe(1);
    expect(await bookingOf(bookingA)).toMatchObject({ total_amount: "90000.00", base_price: "90000.00", outstanding_amount: "10.00" });
  });

  it("positive control: service_role CAN change price and status", async () => {
    const res = await db.asServiceRole((s) =>
      s.attempt("UPDATE bookings SET total_amount = 80000, status = 'confirmed' WHERE id = $1", [bookingA]),
    );
    expect(res.ok, res.message).toBe(true);
    expect(res.rowCount).toBe(1);
    expect(await bookingOf(bookingA)).toMatchObject({ total_amount: "80000.00", status: "confirmed" });
  });

  it("positive control: the owner of a booking can still read it", async () => {
    const rows = await db.asUser(customerA, async (s) => (await s.query("SELECT id, total_amount::text FROM bookings WHERE id = $1", [bookingA])).rows);
    expect(rows).toEqual([{ id: bookingA, total_amount: "100000.00" }]);
  });
});

describe("cross-user writes by a customer session", () => {
  it("cannot update another user's profile (including permitted fields)", async () => {
    const before = await profileOf(customerB);
    const name = await db.asUser(customerA, (s) =>
      s.attempt("UPDATE profiles SET full_name = 'Hijacked', phone = '+2340000000000' WHERE id = $1", [customerB]),
    );
    expectNoRowsAffected(name);
    for (const set of ["role = 'admin'", "loyalty_points = 1", "loyalty_tier = 'platinum'"]) {
      expectNoEffect(await db.asUser(customerA, (s) => s.attempt(`UPDATE profiles SET ${set} WHERE id = $1`, [customerB])));
    }
    expect(await profileOf(customerB)).toEqual(before);
  });

  it("cannot move their profile onto another user's id", async () => {
    const res = await db.asUser(customerA, (s) =>
      s.attempt("UPDATE profiles SET id = $1 WHERE id = $2", [customerB, customerA]),
    );
    expectNoEffect(res);
    expect((await db.query("SELECT 1 FROM profiles WHERE id = $1", [customerA])).rowCount).toBe(1);
  });

  it("cannot read or update another user's booking", async () => {
    const before = await bookingOf(bookingB);
    const read = await db.asUser(customerA, (s) => s.attempt("SELECT id FROM bookings WHERE id = $1", [bookingB]));
    expect(read.rows).toHaveLength(0);
    for (const set of ["total_amount = 1", "status = 'cancelled'", "base_price = 1"]) {
      expectNoRowsAffected(await db.asUser(customerA, (s) => s.attempt(`UPDATE bookings SET ${set} WHERE id = $1`, [bookingB])));
    }
    expectNoRowsAffected(await db.asUser(customerA, (s) => s.attempt("DELETE FROM bookings WHERE id = $1", [bookingB])));
    expect(await bookingOf(bookingB)).toEqual(before);
  });

  it("an anonymous session cannot write profiles, bookings or roles", async () => {
    const before = { p: await profileOf(customerA), b: await bookingOf(bookingA), r: await rolesOf(customerA) };
    const attempts = [
      `UPDATE profiles SET role = 'admin' WHERE id = '${customerA}'`,
      `UPDATE bookings SET total_amount = 1 WHERE id = '${bookingA}'`,
      `INSERT INTO user_roles (user_id, role_id) SELECT '${customerA}', id FROM roles WHERE name = 'Administrator'`,
    ];
    for (const sql of attempts) {
      expectNoEffect(await db.asAnon((s) => s.attempt(sql)));
    }
    expect({ p: await profileOf(customerA), b: await bookingOf(bookingA), r: await rolesOf(customerA) }).toEqual(before);
  });
});
