/**
 * Integration Tests for Booking Flow
 * Task 40.2: Test complete booking creation, payment processing, confirmation, and loyalty points
 * Requirements: 54.2
 *
 * The actions run for real against an in-memory Supabase double (no live
 * database): the user-session client, the service-role client and the
 * provider/email boundaries are replaced; pricing, validation and booking
 * logic are not.
 */

import { describe, it, expect, beforeEach, vi } from "vitest";
import { createBooking, cancelBooking } from "../bookings";
import { initializePayment, verifyPayment } from "../payments";
import { redeemPoints } from "../loyalty";
import { generateReference } from "@/lib/booking/reference";
import { callsTo, createFakeClient, type QueryResult } from "./supabase-mock";

const state = vi.hoisted(() => ({
  user: { id: "customer-123", email: "customer@example.com" } as {
    id: string;
    email: string;
  } | null,
  userClient: null as any,
  serviceClient: null as any,
  rpc: vi.fn(),
  confirmVerifiedBooking: vi.fn(),
  transitionBooking: vi.fn(),
  providerInit: vi.fn(),
  providerVerify: vi.fn(),
  sendCancellationEmail: vi.fn(),
  loyaltyRedeem: vi.fn(),
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn(async () => state.userClient),
}));

vi.mock("@/lib/supabase/service", () => ({
  createServiceRoleClient: vi.fn(() => state.serviceClient),
}));

vi.mock("next/headers", () => ({
  headers: vi.fn(async () => new Headers({ "x-forwarded-for": "127.0.0.1" })),
}));

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

vi.mock("@/lib/utils/rate-limit", () => ({
  bookingRateLimit: { limit: vi.fn(async () => ({ success: true })) },
  getClientIdentifier: vi.fn(() => "test-client"),
}));

vi.mock("@/lib/booking/transition", () => ({
  transitionBooking: state.transitionBooking,
  confirmVerifiedBooking: state.confirmVerifiedBooking,
}));

vi.mock("@/lib/services/payment.service", () => ({
  PaymentService: {
    generatePaymentReference: vi.fn((id: string) => `PAY-${id}`),
    initializePayment: state.providerInit,
    verifyPayment: state.providerVerify,
  },
}));

vi.mock("@/lib/services/email.service", () => ({
  EmailService: { sendCancellationEmail: state.sendCancellationEmail },
}));

vi.mock("@/lib/services/loyalty.service", () => ({
  awardPoints: vi.fn(),
  redeemPoints: state.loyaltyRedeem,
  getPointsBalance: vi.fn(),
  getTransactionHistory: vi.fn(),
}));

const DAY = 24 * 60 * 60 * 1000;
const inDays = (n: number) => new Date(Date.now() + n * DAY);

const PRICING_RULE = {
  id: "rule-1",
  version: 1,
  scope: "global",
  vehicle_id: null,
  category_id: null,
  service_type: null,
  unit: "day",
  segment: "base",
  amount_kobo: 5_000_000, // NGN 50,000 per day
  adjustment_percent: null,
  date_range: null,
  day_of_week: null,
  priority: 0,
  is_active: true,
};

const VEHICLE = {
  id: "vehicle-123",
  category_id: null,
  status: "available",
  is_available: true,
  chauffeur_available: true,
  self_drive_available: true,
};

const ok = (data: unknown): QueryResult => ({ data, error: null });

function useClients(
  userTables: Record<string, QueryResult> = {},
  serviceTables: Record<string, QueryResult> = {},
) {
  const user = createFakeClient(userTables, {
    auth: {
      getUser: vi.fn(async () => ({
        data: { user: state.user },
        error: state.user ? null : { message: "no session" },
      })),
    },
  });
  const service = createFakeClient(
    {
      vehicles: ok(VEHICLE),
      profiles: ok({ loyalty_points: 0 }),
      pricing_rules: ok([PRICING_RULE]),
      system_settings: ok(null),
      ...serviceTables,
    },
    { rpc: state.rpc },
  );
  state.userClient = user.client;
  state.serviceClient = service.client;
  return { user, service };
}

const bookingRequest = (overrides: Record<string, unknown> = {}) => ({
  vehicleId: "vehicle-123",
  serviceType: "daily_rental" as const,
  pickupAt: inDays(3),
  returnAt: inDays(7),
  pickupLocation: "Hilton Lagos",
  dropoffLocation: "Hilton Lagos",
  extras: [],
  guestInfo: { roomNumber: "501" },
  ...overrides,
});

const RPC_OK = {
  data: {
    ok: true,
    booking_id: "booking-123",
    reference_number: generateReference(new Date()),
    hold_expires_at: inDays(1).toISOString(),
  },
  error: null,
};

beforeEach(() => {
  vi.clearAllMocks();
  state.user = { id: "customer-123", email: "customer@example.com" };
  state.rpc.mockResolvedValue(RPC_OK);
  state.transitionBooking.mockResolvedValue({ ok: true });
  state.confirmVerifiedBooking.mockResolvedValue({ ok: true });
  state.sendCancellationEmail.mockResolvedValue(true);
  useClients();
});

describe("Booking Flow Integration Tests", () => {
  describe("Complete Booking Creation", () => {
    it("should create booking with all required fields", async () => {
      const result = await createBooking(bookingRequest() as any);

      expect(result.success).toBe(true);
      expect(result.data?.bookingId).toBe("booking-123");

      const [name, args] = state.rpc.mock.calls[0];
      expect(name).toBe("create_booking_tx");
      expect(args).toMatchObject({
        p_customer_id: "customer-123",
        p_vehicle_id: "vehicle-123",
        p_service_type: "daily_rental",
        p_pickup_location: "Hilton Lagos",
        p_guest_info: { roomNumber: "501" },
      });
    });

    it("rejects a sample listing before any booking row is written (premium-redesign Req 13.11)", async () => {
      useClients({}, { vehicles: ok({ ...VEHICLE, is_sample: true }) });

      const result = await createBooking(bookingRequest() as any);

      expect(result.success).toBe(false);
      expect(result.code).toBe("VALIDATION_FAILED");
      expect(result.fieldErrors).toContainEqual(
        expect.objectContaining({ field: "vehicleId", message: expect.stringMatching(/sample listing/i) }),
      );
      expect(state.rpc).not.toHaveBeenCalled();
    });

    it("should price on the server and ignore client-supplied amounts", async () => {
      await createBooking(
        bookingRequest({
          pricing: { totalKobo: 1 },
          totalAmount: 1,
        }) as any,
      );

      const { p_quote } = state.rpc.mock.calls[0][1];
      // 4 billable days at NGN 50,000 plus 7.5% tax
      expect(p_quote.baseKobo).toBe(4 * 5_000_000);
      expect(p_quote.totalKobo).toBeGreaterThan(4 * 5_000_000);
      expect(p_quote.totalKobo).not.toBe(1);
    });

    it("should reject a request when the user is not signed in", async () => {
      state.user = null;
      const result = await createBooking(bookingRequest() as any);

      expect(result.success).toBe(false);
      expect(result.code).toBe("UNAUTHENTICATED");
      expect(state.rpc).not.toHaveBeenCalled();
    });

    it("should reject an invalid request before touching the database RPC", async () => {
      const result = await createBooking(
        bookingRequest({ pickupAt: inDays(-1), returnAt: inDays(2) }) as any,
      );

      expect(result.success).toBe(false);
      expect(result.code).toBe("VALIDATION_FAILED");
      expect(state.rpc).not.toHaveBeenCalled();
    });

    it("should prevent double booking for same vehicle", async () => {
      state.rpc.mockResolvedValue({
        data: { ok: false, code: "VEHICLE_UNAVAILABLE" },
        error: null,
      });

      const result = await createBooking(bookingRequest() as any);

      expect(result.success).toBe(false);
      expect(result.code).toBe("VEHICLE_UNAVAILABLE");
      expect(result.error).toContain("no longer available");
    });

    it("should map a database exclusion violation to an unavailable vehicle", async () => {
      state.rpc.mockResolvedValue({ data: null, error: { code: "23P01" } });

      const result = await createBooking(bookingRequest() as any);

      expect(result.success).toBe(false);
      expect(result.code).toBe("VEHICLE_UNAVAILABLE");
    });

    it("should include extras in booking total", async () => {
      const result = await createBooking(
        bookingRequest({
          extras: [
            { extraType: "child_seat", quantity: 1 },
            { extraType: "insurance", quantity: 1 },
          ],
        }) as any,
      );

      expect(result.success).toBe(true);
      const { p_extras, p_quote } = state.rpc.mock.calls[0][1];
      // NGN 2,000 + NGN 5,000 per day, 4 billable days, in kobo
      const extrasTotal = p_extras.reduce(
        (sum: number, e: { priceKobo: number }) => sum + e.priceKobo,
        0,
      );
      expect(extrasTotal).toBe((2000 + 5000) * 100 * 4);
      expect(p_quote.totalKobo).toBeGreaterThanOrEqual(
        4 * 5_000_000 + extrasTotal,
      );
    });

    it("should reject extras that are not in the catalogue", async () => {
      const result = await createBooking(
        bookingRequest({
          extras: [{ extraType: "jetpack", quantity: 1 }],
        }) as any,
      );

      expect(result.success).toBe(false);
      expect(result.code).toBe("INVALID_INPUT");
    });
  });

  describe("Payment Processing", () => {
    const payableBooking = () => ({
      id: "booking-123",
      status: "awaiting_payment",
      hold_expires_at: inDays(1).toISOString(),
      vehicle_id: "vehicle-123",
      reference_number: "HR-240601-ABCDEF",
      customer: { email: "customer@example.com" },
    });

    beforeEach(() => {
      state.providerInit.mockResolvedValue({
        success: true,
        authorizationUrl: "https://paystack.com/pay/xyz",
        reference: "PAY-booking-123",
      });
    });

    it("should initialize payment with the amount from the price snapshot", async () => {
      const { service } = useClients(
        { bookings: ok(payableBooking()) },
        {
          booking_price_snapshots: ok({
            quote: { totalKobo: 5_500_000, amountDueNowKobo: 5_500_000 },
          }),
          payments: ok({ id: "payment-1" }),
        },
      );

      // The second argument is the provider; there is no amount parameter.
      const result = await initializePayment("booking-123", "paystack");

      expect(result.success).toBe(true);
      expect(state.providerInit).toHaveBeenCalledTimes(1);
      const [provider, amountNaira, email, reference] =
        state.providerInit.mock.calls[0];
      expect(provider).toBe("paystack");
      expect(amountNaira).toBe(55_000);
      expect(email).toBe("customer@example.com");
      expect(reference).toBe("PAY-booking-123");
      expect(callsTo(service.log, "payments", "insert")[0].args[0]).toMatchObject(
        { amount_kobo: 5_500_000, provider: "paystack", purpose: "full" },
      );
    });

    it("should refuse payment when the hold has expired", async () => {
      useClients({
        bookings: ok({
          ...payableBooking(),
          hold_expires_at: inDays(-1).toISOString(),
        }),
      });

      const result = await initializePayment("booking-123", "paystack");

      expect(result.success).toBe(false);
      expect(result.error).toContain("expired");
      expect(state.providerInit).not.toHaveBeenCalled();
    });

    it("should verify payment before confirming booking", async () => {
      state.providerVerify.mockResolvedValue({
        success: true,
        status: "success",
        amount: 55000,
        reference: "pay-ref-123",
      });
      useClients({
        payments: ok({ booking_id: "booking-123" }),
        bookings: ok([{ id: "booking-123", status: "awaiting_payment" }]),
      });

      const result = await verifyPayment("pay-ref-123", "paystack");

      expect(result.success).toBe(true);
      expect(state.providerVerify).toHaveBeenCalledWith(
        "paystack",
        "pay-ref-123",
      );
      expect(state.confirmVerifiedBooking).toHaveBeenCalledWith("booking-123");
    });

    it("should handle payment failure gracefully", async () => {
      state.providerVerify.mockResolvedValue({
        success: false,
        message: "Payment failed",
      });

      const result = await verifyPayment("pay-ref-123", "paystack");

      expect(result.success).toBe(false);
      expect(result.error).toBe("Payment failed");
      expect(state.confirmVerifiedBooking).not.toHaveBeenCalled();
    });
  });

  describe("Booking Confirmation", () => {
    it("should return the unique booking reference generated by the database", async () => {
      const result = await createBooking(bookingRequest() as any);

      expect(result.data?.referenceNumber).toMatch(
        /^HR-\d{6}-[A-HJKMNP-Z2-9]{6}$/,
      );
      expect(result.data?.referenceNumber).toBe(
        RPC_OK.data.reference_number,
      );
    });
  });

  describe("Loyalty Points Award", () => {
    it("should apply loyalty discount when points available", async () => {
      state.loyaltyRedeem.mockResolvedValue({ success: true, newBalance: 0 });

      const result = await redeemPoints("customer-123", 5000, "booking-123");

      expect(result.success).toBe(true);
      expect(result.data?.discountAmount).toBe(5000);
      expect(state.loyaltyRedeem).toHaveBeenCalledWith(
        "customer-123",
        5000,
        "booking-123",
      );
    });

    it("should not allow negative loyalty balance", async () => {
      state.loyaltyRedeem.mockResolvedValue({
        success: false,
        newBalance: 1000,
        error: "Insufficient loyalty points balance",
      });

      const result = await redeemPoints("customer-123", 10000, "booking-123");

      expect(result.success).toBe(false);
      expect(result.error).toContain("Insufficient");
    });
  });

  describe("Booking Cancellation", () => {
    const cancellable = (overrides: Record<string, unknown> = {}) => ({
      id: "booking-123",
      status: "confirmed",
      total_amount: 55000,
      start_date: inDays(10).toISOString(),
      vehicle_id: "vehicle-123",
      reference_number: "HR-240601-ABCDEF",
      loyalty_discount: 0,
      guest_info: {},
      vehicle: { brand: "Mercedes-Benz", model: "S-Class" },
      customer: { full_name: "Test User", email: "customer@example.com" },
      ...overrides,
    });

    it("should cancel booking and calculate refund", async () => {
      const { user } = useClients({ bookings: ok(cancellable()) });

      const result = await cancelBooking("booking-123", "Customer request");

      expect(result.success).toBe(true);
      expect(result.data).toEqual({
        refundAmount: 55000,
        refundPercentage: 100,
      });
      expect(callsTo(user.log, "bookings", "update")[0].args[0]).toMatchObject({
        status: "cancelled",
        guest_info: { cancellation_reason: "Customer request" },
      });
    });

    it("should refund 50% when cancelling 3-7 days before start", async () => {
      useClients({
        bookings: ok(cancellable({ start_date: inDays(5).toISOString() })),
      });

      const result = await cancelBooking("booking-123", "Change of plans");

      expect(result.data).toEqual({
        refundAmount: 27500,
        refundPercentage: 50,
      });
    });

    it("should not refund when cancelling less than 3 days before start", async () => {
      useClients({
        bookings: ok(cancellable({ start_date: inDays(1).toISOString() })),
      });

      const result = await cancelBooking("booking-123", "Change of plans");

      expect(result.data).toEqual({ refundAmount: 0, refundPercentage: 0 });
    });

    it("should send cancellation email", async () => {
      useClients({ bookings: ok(cancellable()) });

      await cancelBooking("booking-123", "Customer request");

      expect(state.sendCancellationEmail).toHaveBeenCalledWith(
        "customer@example.com",
        expect.objectContaining({
          referenceNumber: "HR-240601-ABCDEF",
          vehicleName: "Mercedes-Benz S-Class",
          refundAmount: 55000,
          cancellationReason: "Customer request",
        }),
      );
    });

    it("should still cancel when the cancellation email fails", async () => {
      state.sendCancellationEmail.mockRejectedValue(new Error("smtp down"));
      useClients({ bookings: ok(cancellable()) });

      const result = await cancelBooking("booking-123", "Customer request");

      expect(result.success).toBe(true);
    });

    it("should refund loyalty points on cancellation", async () => {
      const { user } = useClients({
        bookings: ok(cancellable({ loyalty_discount: 5000 })),
        profiles: ok({ loyalty_points: 100 }),
      });

      const result = await cancelBooking("booking-123", "Customer request");

      expect(result.success).toBe(true);
      expect(callsTo(user.log, "profiles", "update")[0].args[0]).toEqual({
        loyalty_points: 5100,
      });
      expect(
        callsTo(user.log, "loyalty_transactions", "insert")[0].args[0],
      ).toMatchObject({
        customer_id: "customer-123",
        booking_id: "booking-123",
        points_change: 5000,
      });
    });

    it("should not cancel a booking that is already cancelled", async () => {
      const { user } = useClients({
        bookings: ok(cancellable({ status: "cancelled" })),
      });

      const result = await cancelBooking("booking-123", "Again");

      expect(result.success).toBe(false);
      expect(result.error).toContain("already cancelled");
      expect(callsTo(user.log, "bookings", "update")).toHaveLength(0);
    });
  });
});
