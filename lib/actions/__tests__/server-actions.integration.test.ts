/**
 * Integration Tests for Server Actions
 * Task 40.3: Test vehicle CRUD, booking operations, review submission, and loyalty operations
 * Requirements: 54.2
 *
 * Actions (and the loyalty service) run for real against an in-memory
 * Supabase double. Only the Supabase client, the permission guard, storage
 * and the booking state machine are replaced.
 */

import { describe, it, expect, beforeEach, vi } from "vitest";
import {
  getVehicles,
  getVehicleById,
  createVehicle,
  updateVehicle,
  deleteVehicle,
} from "../vehicles";
import {
  submitReview,
  getVehicleReviews,
  calculateAverageRating,
} from "../reviews";
import {
  awardPoints,
  redeemPoints,
  getPointsBalance,
  getTransactionHistory,
} from "../loyalty";
import { changeBookingStatus, getCustomerBookings } from "../bookings";
import { callsTo, createFakeClient, type QueryResult } from "./supabase-mock";

const state = vi.hoisted(() => ({
  client: null as any,
  user: { id: "customer-1" } as { id: string } | null,
  guard: { ok: true, userId: "admin-1" } as
    | { ok: true; userId: string }
    | { ok: false; error: string },
  deleteVehicleImages: vi.fn(),
  transitionBooking: vi.fn(),
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn(async () => state.client),
}));

vi.mock("@/lib/supabase/service", () => ({
  createServiceRoleClient: vi.fn(),
}));

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

vi.mock("next/headers", () => ({
  headers: vi.fn(async () => new Headers()),
}));

vi.mock("@/lib/auth/with-permission", () => ({
  guardPermission: vi.fn(async () => state.guard),
}));

vi.mock("@/lib/utils/storage", () => ({
  deleteVehicleImages: state.deleteVehicleImages,
}));

vi.mock("@/lib/booking/transition", () => ({
  transitionBooking: state.transitionBooking,
}));

vi.mock("@/lib/utils/rate-limit", () => ({
  bookingRateLimit: { limit: vi.fn(async () => ({ success: true })) },
  getClientIdentifier: vi.fn(() => "test-client"),
}));

const ok = (data: unknown): QueryResult => ({ data, error: null });

function useClient(tables: Record<string, QueryResult> = {}) {
  const fake = createFakeClient(tables, {
    auth: {
      getUser: vi.fn(async () => ({
        data: { user: state.user },
        error: state.user ? null : { message: "no session" },
      })),
    },
  });
  state.client = fake.client;
  return fake;
}

const BOOKING_ID = "11111111-1111-4111-8111-111111111111";

beforeEach(() => {
  vi.clearAllMocks();
  state.user = { id: "customer-1" };
  state.guard = { ok: true, userId: "admin-1" };
  state.transitionBooking.mockResolvedValue({
    ok: true,
    fromStatus: "confirmed",
    toStatus: "active",
  });
  useClient();
});

describe("Server Actions Integration Tests", () => {
  describe("Vehicle CRUD Operations", () => {
    it("should retrieve all vehicles with filters", async () => {
      const { log } = useClient({
        vehicles: ok([
          { id: "vehicle-1", brand: "Mercedes-Benz", type: "sedan" },
          { id: "vehicle-2", brand: "BMW", type: "sedan" },
        ]),
      });

      const result = await getVehicles({ type: "sedan" });

      expect(result.success).toBe(true);
      expect(result.data).toHaveLength(2);
      expect(result.data?.[0].type).toBe("sedan");
      expect(callsTo(log, "vehicles", "eq")[0].args).toEqual(["type", "sedan"]);
      // Public queries hide inactive vehicles
      expect(callsTo(log, "vehicles", "neq")[0].args).toEqual([
        "status",
        "inactive",
      ]);
    });

    it("should retrieve single vehicle by ID with reviews", async () => {
      useClient({
        vehicles: ok({ id: "vehicle-1", brand: "Mercedes-Benz" }),
        reviews: ok([
          { rating: 5, comment: "Excellent!" },
          { rating: 4, comment: "Great car" },
        ]),
      });

      const result = await getVehicleById("vehicle-1");

      expect(result.success).toBe(true);
      expect(result.data?.id).toBe("vehicle-1");
      expect(result.data?.reviews).toHaveLength(2);
      expect(result.data?.averageRating).toBe(4.5);
      expect(result.data?.reviewCount).toBe(2);
    });

    it("should report a missing vehicle", async () => {
      useClient({ vehicles: ok(null) });

      const result = await getVehicleById("missing");

      expect(result.success).toBe(false);
      expect(result.error).toBe("Vehicle not found");
    });

    const vehicleData = {
      brand: "Rolls-Royce",
      model: "Phantom",
      year: 2024,
      type: "luxury" as const,
      passengers: 4,
      transmission: "automatic" as const,
      price_per_day: 150000,
      description: "Ultimate luxury sedan",
      specifications: {},
    };

    it("should create new vehicle (admin only)", async () => {
      const { log } = useClient({
        "vehicles:insert": ok({ id: "vehicle-new" }),
      });

      const result = await createVehicle(vehicleData);

      expect(result.success).toBe(true);
      expect(result.data?.vehicleId).toBe("vehicle-new");
      expect(callsTo(log, "vehicles", "insert")[0].args[0]).toMatchObject({
        brand: "Rolls-Royce",
        price_per_day: 150000,
      });
    });

    it("should refuse to create a vehicle without permission", async () => {
      state.guard = { ok: false, error: "Forbidden" };
      const { log } = useClient();

      const result = await createVehicle(vehicleData);

      expect(result.success).toBe(false);
      expect(result.error).toBe("Forbidden");
      expect(callsTo(log, "vehicles", "insert")).toHaveLength(0);
    });

    it("should update existing vehicle", async () => {
      const { log } = useClient({ vehicles: ok(null) });

      const result = await updateVehicle("vehicle-1", {
        price_per_day: 55000,
      });

      expect(result.success).toBe(true);
      expect(callsTo(log, "vehicles", "update")[0].args[0]).toEqual({
        price_per_day: 55000,
      });
      expect(callsTo(log, "vehicles", "eq")[0].args).toEqual([
        "id",
        "vehicle-1",
      ]);
    });

    it("should soft delete vehicle and remove images", async () => {
      const { log } = useClient({
        bookings: ok([]), // no active bookings
        vehicle_images: ok([
          { image_url: "https://x.supabase.co/vehicle-images/v1/a.jpg" },
          { image_url: "https://x.supabase.co/vehicle-images/v1/b.jpg" },
        ]),
        vehicles: ok(null),
      });

      const result = await deleteVehicle("vehicle-1");

      expect(result.success).toBe(true);
      expect(state.deleteVehicleImages).toHaveBeenCalledWith([
        "v1/a.jpg",
        "v1/b.jpg",
      ]);
      expect(callsTo(log, "vehicles", "update")[0].args[0]).toEqual({
        is_available: false,
      });
      expect(callsTo(log, "vehicle_images", "delete")).toHaveLength(1);
    });

    it("should prevent deleting vehicle with active bookings", async () => {
      const { log } = useClient({
        bookings: ok([{ id: "booking-1" }]),
      });

      const result = await deleteVehicle("vehicle-1");

      expect(result.success).toBe(false);
      expect(result.error).toContain("active bookings");
      expect(callsTo(log, "vehicles", "update")).toHaveLength(0);
      expect(state.deleteVehicleImages).not.toHaveBeenCalled();
    });
  });

  describe("Review Submission Operations", () => {
    const completedBooking = {
      id: BOOKING_ID,
      status: "completed",
      customer_id: "customer-1",
      vehicle_id: "vehicle-1",
    };

    it("should submit review for completed booking", async () => {
      const { log } = useClient({
        bookings: ok(completedBooking),
        "reviews:select": ok(null), // no existing review
        "reviews:insert": ok({ id: "review-1" }),
      });

      const result = await submitReview({
        bookingId: BOOKING_ID,
        rating: 5,
        comment: "Excellent service!",
      });

      expect(result.success).toBe(true);
      expect(result.data?.reviewId).toBe("review-1");
      expect(callsTo(log, "reviews", "insert")[0].args[0]).toMatchObject({
        booking_id: BOOKING_ID,
        customer_id: "customer-1",
        vehicle_id: "vehicle-1",
        rating: 5,
      });
    });

    it("should refuse a review for a booking that is not completed", async () => {
      useClient({ bookings: ok({ ...completedBooking, status: "confirmed" }) });

      const result = await submitReview({ bookingId: BOOKING_ID, rating: 5 });

      expect(result.success).toBe(false);
      expect(result.error).toContain("completed");
    });

    it("should prevent duplicate reviews for same booking", async () => {
      const { log } = useClient({
        bookings: ok(completedBooking),
        "reviews:select": ok({ id: "review-1" }),
      });

      const result = await submitReview({
        bookingId: BOOKING_ID,
        rating: 5,
        comment: "Excellent service!",
      });

      expect(result.success).toBe(false);
      expect(result.error).toContain("already submitted");
      expect(callsTo(log, "reviews", "insert")).toHaveLength(0);
    });

    it("should validate rating is between 1 and 5", async () => {
      const { log } = useClient({ bookings: ok(completedBooking) });

      const result = await submitReview({
        bookingId: BOOKING_ID,
        rating: 6, // Invalid rating
        comment: "Test",
      });

      expect(result.success).toBe(false);
      expect(result.error).toMatch(/rating/i);
      expect(callsTo(log, "reviews", "insert")).toHaveLength(0);
    });

    it("should require a signed-in user to submit a review", async () => {
      state.user = null;
      useClient();

      const result = await submitReview({ bookingId: BOOKING_ID, rating: 5 });

      expect(result.success).toBe(false);
      expect(result.error).toContain("logged in");
    });

    it("should retrieve all reviews for a vehicle", async () => {
      useClient({
        reviews: ok([
          { id: "review-1", rating: 5, customer: { full_name: "John Doe" } },
          { id: "review-2", rating: 4, customer: { full_name: "Jane Smith" } },
        ]),
      });

      const result = await getVehicleReviews("vehicle-1");

      expect(result.success).toBe(true);
      expect(result.data?.reviews).toHaveLength(2);
    });

    it("should calculate average rating correctly", async () => {
      useClient({
        reviews: ok([{ rating: 5 }, { rating: 4 }, { rating: 5 }, { rating: 3 }]),
      });

      const result = await calculateAverageRating("vehicle-1");

      // (5+4+5+3)/4 = 4.25, rounded by the action to one decimal place
      expect(result.success).toBe(true);
      expect(result.data).toEqual({ averageRating: 4.3, totalReviews: 4 });
    });
  });

  describe("Loyalty Operations", () => {
    it("should award loyalty points (2% of booking amount)", async () => {
      const { log } = useClient({
        profiles: ok({ loyalty_points: 1000 }),
        loyalty_transactions: ok(null),
      });

      const result = await awardPoints("customer-1", 55000, "booking-1");

      expect(result.success).toBe(true);
      expect(callsTo(log, "profiles", "update")[0].args[0]).toEqual({
        loyalty_points: 2100, // 1000 + 2% of 55000
      });
      expect(
        callsTo(log, "loyalty_transactions", "insert")[0].args[0],
      ).toMatchObject({
        points_change: 1100,
        transaction_type: "earned",
        booking_id: "booking-1",
      });
    });

    it("should redeem loyalty points for discount", async () => {
      const { log } = useClient({
        profiles: ok({ loyalty_points: 5000 }),
        loyalty_transactions: ok(null),
      });

      const result = await redeemPoints("customer-1", 3000, "booking-1");

      expect(result.success).toBe(true);
      expect(result.data?.discountAmount).toBe(3000);
      expect(callsTo(log, "profiles", "update")[0].args[0]).toEqual({
        loyalty_points: 2000,
      });
      expect(
        callsTo(log, "loyalty_transactions", "insert")[0].args[0],
      ).toMatchObject({ points_change: -3000, transaction_type: "redeemed" });
    });

    it("should prevent redeeming more points than available", async () => {
      const { log } = useClient({ profiles: ok({ loyalty_points: 1000 }) });

      const result = await redeemPoints("customer-1", 5000, "booking-1");

      expect(result.success).toBe(false);
      expect(result.error).toContain("Insufficient");
      expect(callsTo(log, "profiles", "update")).toHaveLength(0);
    });

    it("should retrieve current points balance", async () => {
      useClient({
        profiles: ok({ loyalty_points: 7500, loyalty_tier: "silver" }),
      });

      const result = await getPointsBalance("customer-1");

      expect(result.success).toBe(true);
      expect(result.data).toEqual({ points: 7500, tier: "silver" });
    });

    it("should record all loyalty transactions", async () => {
      useClient({
        loyalty_transactions: ok([
          {
            id: "txn-1",
            points_change: 1100,
            transaction_type: "earned",
            description: null,
            created_at: "2024-01-01",
          },
          {
            id: "txn-2",
            points_change: -500,
            transaction_type: "redeemed",
            description: null,
            created_at: "2024-01-05",
          },
        ]),
      });

      const result = await getTransactionHistory("customer-1");

      expect(result.success).toBe(true);
      expect(result.data?.transactions).toHaveLength(2);
      expect(result.data?.transactions[0].transaction_type).toBe("earned");
    });
  });

  describe("Booking Operations", () => {
    it("should retrieve customer bookings with filters", async () => {
      const { log } = useClient({
        bookings: ok([
          { id: "booking-1", status: "confirmed" },
          { id: "booking-2", status: "confirmed" },
        ]),
      });

      const result = await getCustomerBookings({ status: "confirmed" });

      expect(result.success).toBe(true);
      expect(result.data?.bookings).toHaveLength(2);
      const eqs = callsTo(log, "bookings", "eq").map((c) => c.args);
      expect(eqs).toContainEqual(["customer_id", "customer-1"]);
      expect(eqs).toContainEqual(["status", "confirmed"]);
    });

    it("should update booking status", async () => {
      const result = await changeBookingStatus(
        "booking-1",
        "active",
        "Customer collected the vehicle",
      );

      expect(result.success).toBe(true);
      expect(result.data).toEqual({
        fromStatus: "confirmed",
        toStatus: "active",
      });
      expect(state.transitionBooking).toHaveBeenCalledWith(
        expect.objectContaining({
          bookingId: "booking-1",
          toStatus: "active",
          actor: "admin",
          actorId: "admin-1",
        }),
      );
    });

    it("should not let an admin confirm a booking without verified payment", async () => {
      const result = await changeBookingStatus("booking-1", "confirmed");

      expect(result.success).toBe(false);
      expect(state.transitionBooking).not.toHaveBeenCalled();
    });
  });
});
