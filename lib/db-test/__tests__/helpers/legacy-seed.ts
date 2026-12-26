/**
 * Legacy ("production-like") data for the migration-preservation test (task 10.2).
 *
 * Everything here is written through the superuser connection while the
 * database is still at the pre-004 schema (migrations 001-003 applied):
 * whole-date bookings (start_date/end_date, inclusive), the five legacy
 * statuses, the old confirmed/active-only exclusion constraint, `profiles.role`,
 * and `activity_logs`.
 *
 * Seed shape follows the earlier PGlite verification (task 24.3) and adds the
 * cases the migrations must handle deliberately:
 *  - decimal totals (kobo conversion),
 *  - a Stripe-labelled payment (014),
 *  - pending bookings that overlap each other / a blocking booking (008),
 *  - a chain case (pending that only overlaps an already-cancelled pending),
 *  - a created_at tie broken by id,
 *  - an empty-string payment_reference (must not create a payment).
 */
import type { TestDb } from "../../index";

// ------------------------------------------------------------------ ids

const uuid = (prefix: string, n: number) => `${prefix}-0000-0000-0000-${String(n).padStart(12, "0")}`;
export const userId = (n: number) => uuid("0000000a", n);
export const vehicleId = (n: number) => uuid("0000000b", n);
export const bookingId = (n: number) => uuid("0000000c", n);

export const ADMIN = userId(1);
export const CUST1 = userId(2);
export const CUST2 = userId(3);
export const CUST3 = userId(4);

export const DRIVER_ID = uuid("0000000d", 1);
export const PARTNER_ID = uuid("0000000e", 1);

// -------------------------------------------------------------- profiles

export const LEGACY_PROFILES = [
  { id: ADMIN, email: "admin@legacy.test", name: "Ada Admin", role: "admin", points: 0, phone: null },
  { id: CUST1, email: "c1@legacy.test", name: "Cust One", role: "customer", points: 120, phone: "+2348000000001" },
  { id: CUST2, email: "c2@legacy.test", name: "Cust Two", role: "customer", points: 0, phone: null },
  { id: CUST3, email: "c3@legacy.test", name: "Cust Three", role: "customer", points: 5000, phone: "+2348000000003" },
] as const;

// -------------------------------------------------------------- vehicles

export interface LegacyVehicle {
  n: number;
  brand: string;
  model: string;
  type: "sedan" | "suv" | "limousine" | "luxury";
  price: number;
  available: boolean;
  createdAt: string;
  /** Expected category name after 007. */
  category: string;
  /** Expected current_slug after 018. */
  slug: string;
}

export const LEGACY_VEHICLES: LegacyVehicle[] = [
  { n: 1, brand: "Toyota", model: "Camry", type: "sedan", price: 50000, available: true, createdAt: "2024-01-01T09:00:00Z", category: "Executive Sedan", slug: "toyota-camry" },
  { n: 2, brand: "Toyota", model: "Camry", type: "sedan", price: 52000, available: true, createdAt: "2024-01-02T09:00:00Z", category: "Executive Sedan", slug: "toyota-camry-2" },
  { n: 3, brand: "Lexus", model: "LX 600", type: "suv", price: 150000, available: true, createdAt: "2024-01-03T09:00:00Z", category: "Premium SUV", slug: "lexus-lx-600" },
  { n: 4, brand: "Mercedes-Benz", model: "S-Class", type: "limousine", price: 300000, available: false, createdAt: "2024-01-04T09:00:00Z", category: "Special Occasion", slug: "mercedes-benz-s-class" },
  { n: 5, brand: "Bentley", model: "Bentayga", type: "luxury", price: 500000, available: true, createdAt: "2024-01-05T09:00:00Z", category: "Luxury Sedan", slug: "bentley-bentayga" },
];

// -------------------------------------------------------------- bookings

export type LegacyStatus = "pending" | "confirmed" | "active" | "completed" | "cancelled";

export interface LegacyBooking {
  n: number;
  ref: string;
  customer: string;
  vehicle: number;
  start: string; // YYYY-MM-DD
  end: string;
  base: number;
  extras: number;
  total: number;
  status: LegacyStatus;
  chauffeur?: boolean;
  driver?: boolean;
  partner?: boolean;
  createdAt: string;
  guestInfo?: Record<string, unknown>;
  /** Why this booking is in the seed (also the expectation, see `cancelledByMigration`). */
  note: string;
}

const gi = (reference: string, provider?: string, extra: Record<string, unknown> = {}) => ({
  payment_reference: reference,
  ...(provider ? { payment_provider: provider } : {}),
  ...extra,
});

export const LEGACY_BOOKINGS: LegacyBooking[] = [
  { n: 1, ref: "HR-20250301-AAAAAA", customer: CUST1, vehicle: 1, start: "2025-03-10", end: "2025-03-12", base: 150000, extras: 5000.5, total: 155000.5, status: "confirmed", createdAt: "2025-03-01T10:00:00Z", guestInfo: gi("PSK_REF_1", "paystack", { special_requests: "Cold water", flight: { no: "BA75", terminal: "2" } }), note: "confirmed, decimal total, extras, payment ref" },
  { n: 2, ref: "HR-20250201-BBBBBB", customer: CUST2, vehicle: 1, start: "2025-02-01", end: "2025-02-03", base: 100000, extras: 0, total: 100000, status: "completed", chauffeur: true, driver: true, partner: true, createdAt: "2025-01-20T10:00:00Z", guestInfo: gi("PSK_REF_2"), note: "completed, chauffeur, driver+partner, provider missing" },
  { n: 3, ref: "HR-20250302-CCCCCC", customer: CUST2, vehicle: 1, start: "2025-03-11", end: "2025-03-11", base: 50000, extras: 0, total: 50000, status: "cancelled", createdAt: "2025-03-02T10:00:00Z", guestInfo: gi("PSK_REF_3", "paystack"), note: "cancelled by the customer, overlaps B1 (non-blocking), payment ref" },
  { n: 4, ref: "HR-20250303-DDDDDD", customer: CUST3, vehicle: 1, start: "2025-03-12", end: "2025-03-14", base: 100000, extras: 0, total: 100000, status: "pending", createdAt: "2025-03-03T10:00:00Z", guestInfo: gi("PSK_REF_4", "paystack"), note: "pending overlapping confirmed B1 and B9" },
  { n: 5, ref: "HR-20250304-EEEEEE", customer: CUST1, vehicle: 3, start: "2025-04-01", end: "2025-04-03", base: 450000, extras: 0, total: 450000, status: "pending", createdAt: "2025-03-04T10:00:00Z", note: "pending, earlier of two overlapping pendings" },
  { n: 6, ref: "HR-20250305-FFFFFF", customer: CUST2, vehicle: 3, start: "2025-04-02", end: "2025-04-04", base: 450000, extras: 0, total: 450000, status: "pending", createdAt: "2025-03-05T10:00:00Z", note: "pending overlapping earlier pending B5" },
  { n: 7, ref: "HR-20250306-GGGGGG", customer: CUST3, vehicle: 5, start: "2025-05-01", end: "2025-05-05", base: 2000000, extras: 0, total: 2000000, status: "active", chauffeur: true, createdAt: "2025-03-06T10:00:00Z", guestInfo: gi("FLW_REF_7", "flutterwave"), note: "active, flutterwave" },
  { n: 8, ref: "HR-20250307-HHHHHH", customer: CUST1, vehicle: 2, start: "2025-06-01", end: "2025-06-01", base: 52000, extras: 0, total: 52000, status: "pending", createdAt: "2025-03-07T10:00:00Z", guestInfo: gi("PSK_REF_8", "paystack"), note: "clean pending with payment ref, single-day" },
  { n: 9, ref: "HR-20250308-IIIIII", customer: CUST2, vehicle: 1, start: "2025-03-13", end: "2025-03-13", base: 50000, extras: 0, total: 50000, status: "confirmed", createdAt: "2025-03-08T10:00:00Z", note: "confirmed, back-to-back after B1 (next calendar day)" },
  { n: 10, ref: "HR-20250209-JJJJJJ", customer: CUST3, vehicle: 2, start: "2025-02-10", end: "2025-02-12", base: 104000, extras: 0, total: 104000, status: "completed", createdAt: "2025-02-01T10:00:00Z", guestInfo: gi("STRIPE_REF_10", "stripe", { note: "kept" }), note: "completed, legacy Stripe provider (014 relabels to unknown)" },
  { n: 11, ref: "HR-20250302-KKKKKK", customer: CUST1, vehicle: 4, start: "2025-07-01", end: "2025-07-02", base: 600000, extras: 0, total: 600000, status: "confirmed", createdAt: "2025-03-02T11:00:00Z", note: "confirmed on a vehicle now marked unavailable" },
  { n: 12, ref: "HR-20250310-LLLLLL", customer: CUST2, vehicle: 5, start: "2025-12-30", end: "2026-01-02", base: 2000000, extras: 0, total: 2000000, status: "pending", createdAt: "2025-03-09T10:00:00Z", guestInfo: gi(""), note: "clean pending across new year, empty payment_reference" },
  { n: 13, ref: "HR-20250310-MMMMMM", customer: CUST1, vehicle: 2, start: "2025-09-01", end: "2025-09-03", base: 156000, extras: 0, total: 156000, status: "pending", createdAt: "2025-03-10T10:00:00Z", note: "chain: first pending on V2 in September" },
  { n: 14, ref: "HR-20250311-NNNNNN", customer: CUST2, vehicle: 2, start: "2025-09-03", end: "2025-09-05", base: 156000, extras: 0, total: 156000, status: "pending", createdAt: "2025-03-11T10:00:00Z", note: "chain: overlaps B13 on 3 Sept (cancelled)" },
  { n: 15, ref: "HR-20250312-OOOOOO", customer: CUST3, vehicle: 2, start: "2025-09-05", end: "2025-09-06", base: 104000, extras: 0, total: 104000, status: "pending", createdAt: "2025-03-12T10:00:00Z", note: "chain: overlaps only B14, which is cancelled first, so it survives" },
  { n: 16, ref: "HR-20250315-PPPPPP", customer: CUST1, vehicle: 3, start: "2025-10-01", end: "2025-10-02", base: 300000, extras: 0, total: 300000, status: "pending", createdAt: "2025-03-15T10:00:00Z", note: "tie: same created_at as B17, lower id" },
  { n: 17, ref: "HR-20250315-QQQQQQ", customer: CUST2, vehicle: 3, start: "2025-10-02", end: "2025-10-03", base: 300000, extras: 0, total: 300000, status: "pending", createdAt: "2025-03-15T10:00:00Z", note: "tie: same created_at as B16, higher id, overlaps it" },
  { n: 18, ref: "HR-20250320-RRRRRR", customer: CUST1, vehicle: 5, start: "2025-05-03", end: "2025-05-04", base: 1000000, extras: 0, total: 1000000, status: "pending", createdAt: "2025-03-20T10:00:00Z", note: "pending overlapping active B7" },
  { n: 19, ref: "HR-20250301-SSSSSS", customer: CUST2, vehicle: 4, start: "2025-07-02", end: "2025-07-03", base: 600000, extras: 0, total: 600000, status: "pending", createdAt: "2025-03-01T09:00:00Z", note: "pending created BEFORE confirmed B11 it overlaps" },
];

/**
 * Exactly which pending bookings migration 008 is documented to cancel: a
 * pending booking whose occupied window overlaps a same-vehicle booking that is
 * non-pending and blocking, or a pending one created earlier (ties on id), and
 * which is still pending when the migration reaches it (so a pending that only
 * overlaps an already-cancelled pending survives).
 */
export const CANCELLED_BY_MIGRATION = [4, 6, 14, 17, 18, 19];
export const MIGRATION_CANCEL_REASON =
  "Cancelled by migration 008: overlapped an earlier booking for the same vehicle";

/** Seeded payment_reference rows that 011 must turn into payments (empty string excluded). */
export const EXPECTED_PAYMENTS: Record<string, { bookingN: number; provider: string; status: string; kobo: number }> = {
  PSK_REF_1: { bookingN: 1, provider: "paystack", status: "success", kobo: 15_500_050 },
  PSK_REF_2: { bookingN: 2, provider: "unknown", status: "success", kobo: 10_000_000 },
  PSK_REF_3: { bookingN: 3, provider: "paystack", status: "abandoned", kobo: 5_000_000 },
  // B4 is pending at seed time, cancelled by 008, so 011 sees a cancelled booking.
  PSK_REF_4: { bookingN: 4, provider: "paystack", status: "abandoned", kobo: 10_000_000 },
  FLW_REF_7: { bookingN: 7, provider: "flutterwave", status: "success", kobo: 200_000_000 },
  PSK_REF_8: { bookingN: 8, provider: "paystack", status: "pending", kobo: 5_200_000 },
  STRIPE_REF_10: { bookingN: 10, provider: "unknown", status: "success", kobo: 10_400_000 },
};

// ------------------------------------------------------------------ seed

/** Inserts the whole legacy data set. Requires only migrations 001-003. */
export async function seedLegacyData(db: TestDb): Promise<void> {
  for (const p of LEGACY_PROFILES) {
    await db.query("INSERT INTO auth.users (id, email) VALUES ($1, $2)", [p.id, p.email]);
    await db.query(
      `INSERT INTO profiles (id, email, phone, full_name, role, loyalty_points, preferences, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, '2024-12-01T08:00:00Z')`,
      [p.id, p.email, p.phone, p.name, p.role, p.points, JSON.stringify({ newsletter: p.role === "customer" })],
    );
  }

  for (const v of LEGACY_VEHICLES) {
    await db.query(
      `INSERT INTO vehicles (id, brand, model, year, type, passengers, transmission, price_per_day,
                             description, specifications, is_featured, is_available, created_at)
       VALUES ($1, $2, $3, 2023, $4, 4, 'automatic', $5, $6, $7, $8, $9, $10)`,
      [
        vehicleId(v.n), v.brand, v.model, v.type, v.price, `${v.brand} ${v.model}`,
        JSON.stringify({ colour: "black" }), v.n === 5, v.available, v.createdAt,
      ],
    );
  }
  await db.query(
    "INSERT INTO vehicle_images (vehicle_id, image_url, display_order, is_primary) VALUES ($1, 'https://img.test/1.jpg', 0, true)",
    [vehicleId(1)],
  );
  await db.query("INSERT INTO vehicle_videos (vehicle_id, video_url) VALUES ($1, 'https://vid.test/1.mp4')", [vehicleId(1)]);

  await db.query(
    "INSERT INTO drivers (id, full_name, phone, license_number) VALUES ($1, 'Dayo Driver', '+2348111111111', 'LIC-001')",
    [DRIVER_ID],
  );
  await db.query(
    "INSERT INTO partners (id, name, contact_email, commission_rate) VALUES ($1, 'Lagos Partner', 'partner@legacy.test', 12.5)",
    [PARTNER_ID],
  );

  for (const b of LEGACY_BOOKINGS) {
    await db.query(
      `INSERT INTO bookings
         (id, reference_number, customer_id, vehicle_id, driver_id, start_date, end_date,
          base_price, extras_price, seasonal_multiplier, loyalty_discount, total_amount, status,
          chauffeur_requested, guest_info, partner_id, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 1.25, 0, $10, $11, $12, $13, $14, $15)`,
      [
        bookingId(b.n), b.ref, b.customer, vehicleId(b.vehicle), b.driver ? DRIVER_ID : null,
        b.start, b.end, b.base, b.extras, b.total, b.status, b.chauffeur ?? false,
        JSON.stringify(b.guestInfo ?? {}), b.partner ? PARTNER_ID : null, b.createdAt,
      ],
    );
  }

  await db.query(
    `INSERT INTO booking_extras (booking_id, extra_type, quantity, price) VALUES
       ($1, 'wifi', 1, 3000.25), ($1, 'gps', 2, 2000.25), ($2, 'insurance', 1, 15000)`,
    [bookingId(1), bookingId(7)],
  );
  await db.query(
    `INSERT INTO loyalty_transactions (customer_id, booking_id, points_change, transaction_type, description, created_at) VALUES
       ($1, $2, 120, 'earned', 'Booking HR-20250301-AAAAAA', '2025-03-12T18:00:00Z'),
       ($3, $4, 500, 'earned', 'Booking HR-20250306-GGGGGG', '2025-05-05T18:00:00Z'),
       ($3, NULL, -200, 'redeemed', 'Redeemed on checkout', '2025-05-06T18:00:00Z'),
       ($5, NULL, 50, 'adjusted', 'Goodwill', '2025-03-01T08:00:00Z')`,
    [CUST1, bookingId(1), CUST3, bookingId(7), CUST2],
  );
  await db.query(
    "INSERT INTO reviews (booking_id, customer_id, vehicle_id, rating, comment) VALUES ($1, $2, $3, 5, 'Smooth')",
    [bookingId(2), CUST2, vehicleId(1)],
  );
  await db.query(
    "INSERT INTO gps_locations (vehicle_id, booking_id, latitude, longitude) VALUES ($1, $2, 6.5244, 3.3792)",
    [vehicleId(5), bookingId(7)],
  );
  await db.query(
    "INSERT INTO maintenance_records (vehicle_id, start_date, end_date, maintenance_type) VALUES ($1, '2025-08-01', '2025-08-03', 'service')",
    [vehicleId(1)],
  );
  await db.query(
    "INSERT INTO seasonal_pricing (name, start_date, end_date, multiplier) VALUES ('Christmas', '2025-12-20', '2026-01-05', 1.50)",
  );
  await db.query("INSERT INTO support_tickets (customer_id, subject, description) VALUES ($1, 'Late car', 'Car arrived late')", [CUST1]);
  // No legacy 'stripe' webhooks row here on purpose: migration 014 fails on one
  // (known defect, covered by its own it.fails test in migration-preservation.db.test.ts).
  await db.query(
    `INSERT INTO webhooks (booking_id, provider, event_type, payload, verified)
     VALUES ($1, 'paystack', 'charge.success', '{"ref":"PSK_REF_1"}', true)`,
    [bookingId(1)],
  );
  await db.query("INSERT INTO error_logs (level, message) VALUES ('error', 'legacy error')");
  await db.query(
    `INSERT INTO activity_logs (admin_id, action_type, resource_type, resource_id, changes, created_at) VALUES
       ($1, 'create', 'vehicle', $2, '{"brand":"Toyota"}', '2025-01-05T10:00:00Z'),
       ($1, 'update', 'booking', $3, '{"status":{"old":"pending","new":"confirmed"}}', '2025-03-01T10:05:00Z'),
       ($1, 'cancel', 'booking', $4, '{}', '2025-03-02T10:05:00Z')`,
    [ADMIN, vehicleId(1), bookingId(1), bookingId(3)],
  );
}
