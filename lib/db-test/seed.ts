/**
 * Small seeding helpers for DB integration tests. They run on the superuser
 * pool (RLS and column guards do not apply), so they can create any state a
 * test needs. Call them only after the relevant migrations are applied.
 */
import { randomUUID } from "node:crypto";
import type { TestDb } from "./harness";

export interface SeededUser {
  id: string;
  email: string;
}

/** Inserts auth.users + profiles. The migrations' triggers grant the Customer role. */
export async function createUser(
  db: TestDb,
  opts: { id?: string; email?: string; fullName?: string; phone?: string | null; roles?: string[] } = {},
): Promise<SeededUser> {
  const id = opts.id ?? randomUUID();
  const email = opts.email ?? `${id}@example.test`;
  await db.query("INSERT INTO auth.users (id, email) VALUES ($1, $2)", [id, email]);
  await db.query(
    "INSERT INTO profiles (id, email, full_name, phone) VALUES ($1, $2, $3, $4)",
    [id, email, opts.fullName ?? "Test User", opts.phone ?? null],
  );
  for (const role of opts.roles ?? []) await grantRole(db, id, role);
  return { id, email };
}

/** Assigns a named role (e.g. "Booking_Manager") to a user, as the superuser. */
export async function grantRole(db: TestDb, userId: string, roleName: string): Promise<void> {
  const res = await db.query(
    `INSERT INTO user_roles (user_id, role_id)
     SELECT $1, id FROM roles WHERE name = $2
     ON CONFLICT DO NOTHING`,
    [userId, roleName],
  );
  if (res.rowCount === 0) {
    const exists = await db.query("SELECT 1 FROM user_roles ur JOIN roles r ON r.id = ur.role_id WHERE ur.user_id = $1 AND r.name = $2", [userId, roleName]);
    if (exists.rowCount === 0) throw new Error(`Unknown role: ${roleName}`);
  }
}

export async function createVehicle(
  db: TestDb,
  opts: { id?: string; brand?: string; model?: string; pricePerDay?: number } = {},
): Promise<string> {
  const id = opts.id ?? randomUUID();
  await db.query(
    `INSERT INTO vehicles (id, brand, model, year, type, passengers, transmission, price_per_day)
     VALUES ($1, $2, $3, 2023, 'sedan', 4, 'automatic', $4)`,
    [id, opts.brand ?? "Toyota", opts.model ?? `Camry-${id.slice(0, 8)}`, opts.pricePerDay ?? 50000],
  );
  return id;
}

export interface SeedBookingOptions {
  id?: string;
  customerId: string;
  vehicleId: string;
  reference?: string;
  status?: string;
  basePrice?: number;
  totalAmount?: number;
  pickupAt?: string;
  returnAt?: string;
}

/** Inserts a booking as the superuser (a pending booking by default). */
export async function createBooking(db: TestDb, o: SeedBookingOptions): Promise<string> {
  const id = o.id ?? randomUUID();
  await db.query(
    `INSERT INTO bookings
       (id, reference_number, customer_id, vehicle_id, base_price, total_amount, status, pickup_at, return_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
    [
      id,
      o.reference ?? `HR-TEST-${id.slice(0, 6).toUpperCase()}`,
      o.customerId,
      o.vehicleId,
      o.basePrice ?? 100000,
      o.totalAmount ?? 100000,
      o.status ?? "pending",
      o.pickupAt ?? "2030-01-10T09:00:00+01:00",
      o.returnAt ?? "2030-01-12T18:00:00+01:00",
    ],
  );
  return id;
}
