/**
 * Booking Server Actions
 *
 * Server-side actions for booking management, creation, confirmation, and cancellation.
 * Requirements: 13.5, 13.6, 45.6, 45.7, 6.7, 6.12, 47.4-47.9, 53.2
 */

"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { guardPermission } from "@/lib/auth/with-permission";
import { transitionBooking } from "@/lib/booking/transition";
import { refundPercentageFor } from "@/lib/booking/cancellation-tier";
import type { BookingStatus as BookingStatusValue } from "@/lib/booking/types";
import { bookingRateLimit, getClientIdentifier } from "@/lib/utils/rate-limit";
import type {
  Booking,
  BookingStatus,
  LoyaltyTransactionInsert,
  Profile,
} from "@/types/database.types";
import type { BookingWithDetails } from "@/types/booking.types";
import { createServiceRoleClient } from "@/lib/supabase/service";
import { loadSystemSettings } from "@/lib/settings/server";
import { generateGuestToken, hashGuestToken } from "@/lib/guest/token";
import { parseGuestContact, type GuestContact, type GuestContactInput } from "@/lib/guest/contact";
import { sendGuestBookingEmail } from "@/lib/guest/email";
import { toBookingSettings } from "@/lib/settings/definitions";
import { validateBookingRequest } from "@/lib/booking";
import { CHAUFFEUR_SERVICE_TYPES, type ServiceType } from "@/lib/booking/types";
import { computeQuote, type DiscountCode } from "@/lib/pricing";
import { EXTRA_CATALOG, KOBO_PER_LOYALTY_POINT, mapDiscountCode, mapPricingRule } from "@/lib/pricing/server-inputs";
import { BLOCKING_STATUSES, filterAvailable, type AvailabilityVehicle, type BusyWindow } from "@/lib/availability/core";

/**
 * Action result type for consistent error handling
 */
type ActionResult<T = void> = {
  success: boolean;
  error?: string;
  data?: T;
};

/**
 * Create Booking Input
 *
 * Carries only what the customer chooses. Prices, discounts, tax and totals are
 * never accepted from the client (Requirement 12.2); any extra properties a
 * caller sends (for example `pricing`) are ignored.
 */
interface CreateBookingInput {
  vehicleId: string;
  serviceType: ServiceType;
  /** ISO string or Date; serialised Dates arrive as either. */
  pickupAt: Date | string;
  returnAt: Date | string;
  pickupLocation?: string | null;
  dropoffLocation?: string | null;
  flightNumber?: string | null;
  flightArrivalAt?: Date | string | null;
  extras?: Array<{ extraType: string; quantity: number }>;
  /** Discount code text; resolved and validated on the server. */
  discountCode?: string | null;
  /** Loyalty points the customer wants to redeem (limited to their balance). */
  redeemLoyaltyPoints?: number;
  guestInfo?: {
    roomNumber?: string;
    specialRequests?: string;
  };
}

type CreateBookingErrorCode =
  | "UNAUTHENTICATED"
  | "RATE_LIMITED"
  | "INVALID_INPUT"
  | "VALIDATION_FAILED"
  | "VEHICLE_NOT_FOUND"
  | "VEHICLE_UNAVAILABLE"
  | "PRICING_FAILED"
  | "CODE_NO_LONGER_AVAILABLE"
  | "CODE_CUSTOMER_LIMIT"
  | "GUEST_CHECKOUT_DISABLED"
  | "INTERNAL_ERROR";

export interface AlternativeVehicle {
  id: string;
  name: string;
  slug: string | null;
  categoryId: string | null;
}

type CreateBookingResult = ActionResult<{
  bookingId: string;
  referenceNumber: string;
  holdExpiresAt: string;
  /** Guest bookings only: the raw Guest_Access_Token, returned once and never stored. */
  guestAccessToken?: string;
}> & {
  code?: CreateBookingErrorCode;
  /** Present when code is VEHICLE_UNAVAILABLE: free vehicles of the same category (Req 8.3). */
  alternatives?: AlternativeVehicle[];
  /** Present when code is VALIDATION_FAILED. */
  fieldErrors?: Array<{ field?: string; message: string }>;
};

const MAX_ALTERNATIVES = 5;

function toDate(v: Date | string | null | undefined): Date | null {
  if (v == null) return null;
  const d = v instanceof Date ? v : new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
}

/**
 * Same-category vehicles that are free for the requested window (Req 8.3).
 * Uses the pure availability filter over bookings and maintenance read with
 * the service-role client (the caller's session cannot see other customers'
 * bookings). Only non-identifying vehicle fields are returned.
 */
async function findAlternatives(
  service: any,
  vehicle: { id: string; category_id: string | null },
  window: { pickupAt: Date; returnAt: Date },
  serviceType: ServiceType,
  defaultBufferMinutes: number,
  now: Date,
): Promise<AlternativeVehicle[]> {
  if (!vehicle.category_id) return [];

  const { data: candidates, error } = await service
    .from("vehicles")
    .select(
      "id, brand, model, category_id, status, is_available, buffer_minutes, chauffeur_available, self_drive_available, current_slug",
    )
    .eq("category_id", vehicle.category_id)
    .eq("is_available", true)
    .neq("id", vehicle.id);
  if (error || !candidates?.length) return [];

  const ids = candidates.map((c: any) => c.id);
  const [{ data: bookings }, { data: maintenance }] = await Promise.all([
    service
      .from("bookings")
      .select("vehicle_id, status, occupied_start, occupied_end, hold_expires_at")
      .in("vehicle_id", ids)
      .in("status", Array.from(BLOCKING_STATUSES)),
    service
      .from("maintenance_records")
      .select("vehicle_id, start_date, end_date")
      .in("vehicle_id", ids)
      .in("status", ["scheduled", "in_progress"]),
  ]);

  const busy: BusyWindow[] = [];
  for (const b of bookings ?? []) {
    busy.push({
      vehicleId: b.vehicle_id,
      kind: "booking",
      status: b.status,
      holdExpiresAt: b.hold_expires_at ? new Date(b.hold_expires_at) : null,
      start: new Date(b.occupied_start),
      end: new Date(b.occupied_end),
    });
  }
  // Maintenance days are Africa/Lagos (UTC+1), end date inclusive.
  for (const m of maintenance ?? []) {
    busy.push({
      vehicleId: m.vehicle_id,
      kind: "maintenance",
      start: new Date(`${m.start_date}T00:00:00+01:00`),
      end: new Date(new Date(`${m.end_date}T00:00:00+01:00`).getTime() + 24 * 60 * 60 * 1000),
    });
  }

  const free = filterAvailable<AvailabilityVehicle & { brand: string; model: string; slug: string | null }>(
    candidates.map((c: any) => ({
      id: c.id,
      status: c.status,
      bufferMinutes: c.buffer_minutes,
      categoryId: c.category_id,
      selfDriveAvailable: c.self_drive_available,
      chauffeurAvailable: c.chauffeur_available,
      brand: c.brand,
      model: c.model,
      slug: c.current_slug,
    })),
    busy,
    {
      ...window,
      defaultBufferMinutes,
      requireSelfDrive: serviceType === "self_drive",
      requireChauffeur: CHAUFFEUR_SERVICE_TYPES.has(serviceType),
    },
    now,
  );

  return free.slice(0, MAX_ALTERNATIVES).map((v) => ({
    id: v.id,
    name: `${v.brand} ${v.model}`.trim(),
    slug: v.slug ?? null,
    categoryId: v.categoryId ?? null,
  }));
}

/**
 * Create Booking Action
 *
 * Authenticates from the session, recomputes the quote on the server
 * (computeQuote) and creates the booking through the `create_booking_tx` RPC,
 * which is the arbiter for double-booking (exclusion constraint) and discount
 * code limits. Client-supplied amounts are ignored.
 * Requirements: 8.3, 12.1, 12.2, 13.1
 */
export async function createBooking(input: CreateBookingInput): Promise<CreateBookingResult> {
  return createBookingInternal(input, { kind: "user" });
}

/**
 * Guest variant of createBooking (Requirements 21.1-21.3). Only available while
 * the `guest_checkout_enabled` setting is on. Creates a booking with no
 * customer, a hashed Guest_Access_Token, and emails the reference and access
 * link. The raw token is returned once so the caller can show the link.
 */
export async function createGuestBooking(
  input: CreateBookingInput & { guest: GuestContactInput },
): Promise<CreateBookingResult> {
  try {
    const settings = await loadSystemSettings();
    if (!settings.guestCheckoutEnabled) {
      return {
        success: false,
        code: "GUEST_CHECKOUT_DISABLED",
        error: "Guest checkout is not available. Please sign in or create an account.",
      };
    }
    const parsed = parseGuestContact(input?.guest);
    if (!parsed.ok) {
      return { success: false, code: "INVALID_INPUT", error: parsed.error };
    }
    const token = generateGuestToken();
    const result = await createBookingInternal(input, {
      kind: "guest",
      contact: parsed.contact,
      tokenHash: hashGuestToken(token),
    });
    if (!result.success || !result.data) return result;

    await sendGuestBookingEmail(parsed.contact, result.data.referenceNumber, token);
    return { ...result, data: { ...result.data, guestAccessToken: token } };
  } catch (error) {
    console.error("Unexpected error in createGuestBooking:", error);
    return {
      success: false,
      code: "INTERNAL_ERROR",
      error: "An unexpected error occurred while creating the booking",
    };
  }
}

type BookingActor =
  | { kind: "user" }
  | { kind: "guest"; contact: GuestContact; tokenHash: string };

async function createBookingInternal(
  input: CreateBookingInput,
  actor: BookingActor,
): Promise<CreateBookingResult> {
  try {
    let userId: string | null = null;
    let identifier: string;
    const headersList = await headers();
    const request = new Request("http://localhost", { headers: headersList });

    if (actor.kind === "user") {
      const supabase = await createClient();
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError || !user) {
        return {
          success: false,
          code: "UNAUTHENTICATED",
          error: "You must be logged in to create a booking",
        };
      }
      userId = user.id;
      identifier = getClientIdentifier(request, user.id);
    } else {
      // Guests are limited per IP.
      identifier = `guest:${getClientIdentifier(request)}`;
    }

    // Rate limiting: 3 bookings per hour
    const { success: rateLimitSuccess } = await bookingRateLimit.limit(identifier);
    if (!rateLimitSuccess) {
      return {
        success: false,
        code: "RATE_LIMITED",
        error: "Too many booking attempts. Please try again in an hour.",
      };
    }

    // ---- Parse the choices the client is allowed to make -------------------
    const pickupAt = toDate(input?.pickupAt);
    const returnAt = toDate(input?.returnAt);
    const flightArrivalAt = toDate(input?.flightArrivalAt);
    if (!input?.vehicleId || typeof input.vehicleId !== "string" || !pickupAt || !returnAt) {
      return {
        success: false,
        code: "INVALID_INPUT",
        error: "Vehicle, pickup time and return time are required",
      };
    }

    const extrasInput = input.extras ?? [];
    const seenExtras = new Set<string>();
    for (const e of extrasInput) {
      if (
        !EXTRA_CATALOG[e?.extraType] ||
        !Number.isInteger(e.quantity) ||
        e.quantity < 1 ||
        e.quantity > 20 ||
        seenExtras.has(e.extraType)
      ) {
        return { success: false, code: "INVALID_INPUT", error: "Invalid extras selection" };
      }
      seenExtras.add(e.extraType);
    }

    const redeemPoints = input.redeemLoyaltyPoints ?? 0;
    if (!Number.isInteger(redeemPoints) || redeemPoints < 0) {
      return { success: false, code: "INVALID_INPUT", error: "Invalid loyalty points amount" };
    }

    // ---- Load server-side facts (service role: bypasses RLS, server only) ---
    const service = createServiceRoleClient() as any;
    const now = new Date();

    const [systemSettings, vehicleRes, profileRes, rulesRes, chauffeurFeeRes] = await Promise.all([
      loadSystemSettings(),
      service
        .from("vehicles")
        .select("id, category_id, status, is_available, chauffeur_available, self_drive_available, is_sample")
        .eq("id", input.vehicleId)
        .maybeSingle(),
      userId
        ? service.from("profiles").select("loyalty_points").eq("id", userId).maybeSingle()
        : Promise.resolve({ data: null }),
      service.from("pricing_rules").select("*").eq("is_active", true),
      service.from("system_settings").select("value").eq("key", "chauffeur_fee_kobo").maybeSingle(),
    ]);
    const bookingSettings = toBookingSettings(systemSettings);

    const vehicle = vehicleRes.data;
    if (vehicleRes.error || !vehicle) {
      return { success: false, code: "VEHICLE_NOT_FOUND", error: "Vehicle not found" };
    }
    if (rulesRes.error) {
      console.error("Error loading pricing rules:", rulesRes.error);
      return { success: false, code: "INTERNAL_ERROR", error: "Failed to price this booking. Please try again." };
    }

    // ---- Validate the request (Req 6.x) -------------------------------------
    const validation = validateBookingRequest(
      {
        serviceType: input.serviceType,
        pickupAt,
        returnAt,
        pickupLocation: input.pickupLocation,
        dropoffLocation: input.dropoffLocation,
        flightNumber: input.flightNumber,
        flightArrivalAt,
      },
      {
        selfDriveAvailable: vehicle.self_drive_available !== false,
        chauffeurAvailable: vehicle.chauffeur_available !== false,
        isSample: vehicle.is_sample === true,
      },
      bookingSettings,
      now,
    );
    if (!validation.valid) {
      return {
        success: false,
        code: "VALIDATION_FAILED",
        error: validation.errors[0]?.message ?? "Invalid booking request",
        fieldErrors: validation.errors.map((e) => ({ field: e.field, message: e.message })),
      };
    }

    // A vehicle that is out of service cannot be booked: treat like a conflict.
    const unavailableResult = async (): Promise<CreateBookingResult> => ({
      success: false,
      code: "VEHICLE_UNAVAILABLE",
      error: "This vehicle is no longer available for the selected dates.",
      alternatives: await findAlternatives(
        service,
        vehicle,
        { pickupAt, returnAt },
        input.serviceType,
        systemSettings.bufferMinutes,
        now,
      ),
    });
    if (!vehicle.is_available || vehicle.status === "inactive" || vehicle.status === "maintenance") {
      return unavailableResult();
    }

    // ---- Discount code (resolved by text, validated inside computeQuote) ----
    let discountCode: DiscountCode | null = null;
    let customerCodeUses = 0;
    const codeText = input.discountCode?.trim();
    if (codeText) {
      const { data: codeRow } = await service
        .from("discount_codes")
        .select("*")
        .eq("code", codeText)
        .maybeSingle();
      if (!codeRow) {
        return { success: false, code: "PRICING_FAILED", error: "This discount code is not valid." };
      }
      discountCode = mapDiscountCode(codeRow);
      // A per-customer limit cannot be enforced for a guest (no customer id).
      if (actor.kind === "guest" && discountCode.perCustomerLimit !== null) {
        return {
          success: false,
          code: "PRICING_FAILED",
          error: "Please sign in to use this discount code.",
        };
      }
      const { count } = await service
        .from("discount_code_reservations")
        .select("id", { count: "exact", head: true })
        .eq("code_id", discountCode.id)
        .eq("customer_id", userId)
        .eq("released", false);
      customerCodeUses = count ?? 0;
    }

    // ---- Server-side quote (Req 12.1) --------------------------------------
    // ASSUMPTION: the chauffeur fee is the optional `chauffeur_fee_kobo` system
    // setting (whole kobo, flat per booking); 0 when it is not configured.
    const configuredFee = Number(chauffeurFeeRes?.data?.value);
    const chauffeurFeeKobo = Number.isInteger(configuredFee) && configuredFee > 0 ? configuredFee : 0;
    const loyaltyBalanceKobo = Math.max(0, Number(profileRes?.data?.loyalty_points ?? 0)) * KOBO_PER_LOYALTY_POINT;

    const quoteExtras = extrasInput.map((e) => ({
      id: e.extraType,
      name: EXTRA_CATALOG[e.extraType].name,
      unitPriceKobo: EXTRA_CATALOG[e.extraType].unitPriceKobo,
      quantity: e.quantity,
      perDay: EXTRA_CATALOG[e.extraType].perDay,
    }));

    const quoteResult = computeQuote(
      {
        vehicleId: vehicle.id,
        categoryId: vehicle.category_id ?? null,
        serviceType: input.serviceType,
        pickupAt,
        returnAt,
        chauffeurFeeKobo,
        extras: quoteExtras,
        discountCode,
        customerCodeUses,
        loyaltyRedeemKobo: redeemPoints * KOBO_PER_LOYALTY_POINT,
        loyaltyBalanceKobo,
        now,
      },
      (rulesRes.data ?? []).map(mapPricingRule),
      systemSettings,
    );
    if (!quoteResult.ok) {
      return { success: false, code: "PRICING_FAILED", error: quoteResult.error.message };
    }
    const quote = quoteResult.quote;

    // Extras rows for the RPC: priceKobo is the line total, taken from the quote.
    const rpcExtras = quoteExtras.map((e) => ({
      extraType: e.id,
      quantity: e.quantity,
      priceKobo: e.unitPriceKobo * e.quantity * (e.perDay ? quote.billableDays : 1),
    }));

    // ---- Atomic creation ----------------------------------------------------
    const { data: rpcData, error: rpcError } = await service.rpc("create_booking_tx", {
      p_customer_id: userId,
      p_vehicle_id: vehicle.id,
      p_service_type: input.serviceType,
      p_pickup_at: pickupAt.toISOString(),
      p_return_at: returnAt.toISOString(),
      p_quote: quote,
      p_extras: rpcExtras,
      p_pickup_location: input.pickupLocation ?? null,
      p_dropoff_location: input.dropoffLocation ?? null,
      p_flight_number: input.flightNumber ?? null,
      p_flight_arrival_at: flightArrivalAt ? flightArrivalAt.toISOString() : null,
      p_chauffeur_requested: CHAUFFEUR_SERVICE_TYPES.has(input.serviceType),
      p_guest_info: {
        roomNumber: input.guestInfo?.roomNumber,
        specialRequests: input.guestInfo?.specialRequests,
        ...(actor.kind === "guest"
          ? { full_name: actor.contact.fullName, email: actor.contact.email, phone: actor.contact.phone }
          : {}),
      },
      p_actor_id: userId,
      p_guest_access_token_hash: actor.kind === "guest" ? actor.tokenHash : null,
    });

    // 23P01 (exclusion_violation) is normally mapped inside the RPC, but map it
    // here too in case it ever propagates (Req 8.3).
    if (rpcError?.code === "23P01") {
      return unavailableResult();
    }
    if (rpcError || !rpcData) {
      console.error("create_booking_tx failed:", rpcError);
      return {
        success: false,
        code: "INTERNAL_ERROR",
        error: "Failed to create booking. Please try again.",
      };
    }

    const result = rpcData as {
      ok: boolean;
      code?: string;
      booking_id?: string;
      reference_number?: string;
      hold_expires_at?: string;
    };

    if (!result.ok) {
      switch (result.code) {
        case "VEHICLE_UNAVAILABLE":
        case "VEHICLE_BLOCKED":
          return unavailableResult();
        case "CODE_NO_LONGER_AVAILABLE":
          return {
            success: false,
            code: "CODE_NO_LONGER_AVAILABLE",
            error: "This discount code is no longer available.",
          };
        case "CODE_CUSTOMER_LIMIT":
          return {
            success: false,
            code: "CODE_CUSTOMER_LIMIT",
            error: "You have reached the usage limit for this discount code.",
          };
        default:
          return { success: false, code: "INTERNAL_ERROR", error: "Failed to create booking. Please try again." };
      }
    }

    revalidatePath("/dashboard");
    revalidatePath("/vehicles");

    return {
      success: true,
      data: {
        bookingId: result.booking_id as string,
        referenceNumber: result.reference_number as string,
        holdExpiresAt: result.hold_expires_at as string,
      },
    };
  } catch (error) {
    console.error("Unexpected error in createBooking:", error);
    return {
      success: false,
      code: "INTERNAL_ERROR",
      error: "An unexpected error occurred while creating the booking",
    };
  }
}

/**
 * Cancel Booking Action
 * Cancels a booking with refund calculation based on cancellation policy
 * Requirements: 47.4-47.9
 */
export async function cancelBooking(
  bookingId: string,
  reason: string,
): Promise<ActionResult<{ refundAmount: number; refundPercentage: number }>> {
  try {
    const supabase = await createClient();

    // Get current user
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      return {
        success: false,
        error: "Authentication required",
      };
    }

    // Fetch booking details
    const { data: booking, error: bookingError } = await supabase
      .from("bookings")
      .select(
        "*, vehicle:vehicles(brand, model), customer:profiles!bookings_customer_id_fkey(full_name, email)",
      )
      .eq("id", bookingId)
      .eq("customer_id", user.id)
      .single<
        Booking & {
          vehicle: { brand: string; model: string } | null;
          customer: { full_name: string | null; email: string | null } | null;
        }
      >();

    if (bookingError || !booking) {
      return {
        success: false,
        error: "Booking not found",
      };
    }

    if (booking.status === "cancelled") {
      return {
        success: false,
        error: "Booking is already cancelled",
      };
    }

    if (booking.status === "completed") {
      return {
        success: false,
        error: "Cannot cancel a completed booking",
      };
    }

    // Calculate refund based on cancellation policy
    // Policy:
    // - More than 7 days before: 100% refund
    // - 3-7 days before: 50% refund
    // - Less than 3 days: No refund
    const refundPercentage: number = refundPercentageFor(booking.start_date);

    const refundAmount = (booking.total_amount * refundPercentage) / 100;

    // Update booking status to 'cancelled'
    const { error: updateError } = await supabase
      .from("bookings")
      // @ts-ignore - Supabase type inference issue
      .update({
        status: "cancelled",
        guest_info: {
          ...(booking.guest_info as any),
          cancellation_reason: reason,
          cancelled_at: new Date().toISOString(),
        },
      })
      .eq("id", bookingId);

    if (updateError) {
      console.error("Error cancelling booking:", updateError);
      return {
        success: false,
        error: "Failed to cancel booking",
      };
    }

    // Refund loyalty points if they were used
    if (booking.loyalty_discount > 0) {
      // Calculate points that were redeemed (assuming 1 point = 1 currency unit)
      const pointsToRefund = Math.floor(booking.loyalty_discount);

      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("loyalty_points")
        .eq("id", user.id)
        .single<Profile>();

      if (!profileError && profile) {
        const newPoints = profile.loyalty_points + pointsToRefund;

        const { error: pointsError } = await supabase
          .from("profiles")
          // @ts-ignore - Supabase type inference issue
          .update({ loyalty_points: newPoints })
          .eq("id", user.id);

        if (pointsError) {
          console.error("Error refunding loyalty points:", pointsError);
        }

        // Create loyalty transaction record for refund
        const loyaltyTransaction: LoyaltyTransactionInsert = {
          customer_id: user.id,
          booking_id: bookingId,
          points_change: pointsToRefund,
          transaction_type: "adjusted",
          description: `Refunded ${pointsToRefund} points from cancelled booking ${booking.reference_number}`,
        };

        // @ts-ignore - Supabase type inference issue
        await supabase.from("loyalty_transactions").insert(loyaltyTransaction);
      }
    }

    // Cancellation notification (best effort; the booking is already cancelled).
    const recipient = booking.customer?.email || user.email;
    if (recipient) {
      try {
        const { EmailService } = await import("@/lib/services/email.service");
        await EmailService.sendCancellationEmail(recipient, {
          referenceNumber: booking.reference_number,
          customerName: booking.customer?.full_name || "Customer",
          vehicleName: booking.vehicle
            ? `${booking.vehicle.brand} ${booking.vehicle.model}`
            : "your vehicle",
          refundAmount,
          cancellationReason: reason,
        });
      } catch (emailError) {
        console.error("Error sending cancellation email:", emailError);
      }
    }

    revalidatePath("/dashboard");
    revalidatePath("/vehicles");
    revalidatePath(`/vehicles/${booking.vehicle_id}`);

    return {
      success: true,
      data: {
        refundAmount,
        refundPercentage,
      },
    };
  } catch (error) {
    console.error("Unexpected error in cancelBooking:", error);
    if (error instanceof Error) {
      return {
        success: false,
        error: error.message,
      };
    }
    return {
      success: false,
      error: "An unexpected error occurred while cancelling the booking",
    };
  }
}

/**
 * Get Customer Bookings Action
 * Retrieves all bookings for the current customer with related data
 * Requirements: 13.5
 */
export async function getCustomerBookings(filters?: {
  status?: BookingStatus;
  limit?: number;
}): Promise<ActionResult<{ bookings: BookingWithDetails[] }>> {
  try {
    const supabase = await createClient();

    // Get current user
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      return {
        success: false,
        error: "Authentication required",
      };
    }

    // Build query
    let query = supabase
      .from("bookings")
      .select(
        `
        *,
        vehicle:vehicles(*),
        customer:profiles!bookings_customer_id_fkey(*),
        driver:drivers(*),
        extras:booking_extras(*)
      `,
      )
      .eq("customer_id", user.id)
      .order("created_at", { ascending: false });

    // Apply filters
    if (filters?.status) {
      query = query.eq("status", filters.status);
    }

    if (filters?.limit) {
      query = query.limit(filters.limit);
    }

    const { data: bookings, error: bookingsError } = await query;

    if (bookingsError) {
      console.error("Error fetching bookings:", bookingsError);
      return {
        success: false,
        error: "Failed to fetch bookings",
      };
    }

    return {
      success: true,
      data: { bookings },
    };
  } catch (error) {
    console.error("Unexpected error in getCustomerBookings:", error);
    if (error instanceof Error) {
      return {
        success: false,
        error: error.message,
      };
    }
    return {
      success: false,
      error: "An unexpected error occurred while fetching bookings",
    };
  }
}

/**
 * Get All Bookings (Admin Only)
 * Retrieves all bookings with filtering and sorting for admin management
 * Requirements: 13.2, 13.3, 13.4
 */
export async function getAllBookings(filters?: {
  status?: BookingStatus;
  customerId?: string;
  vehicleId?: string;
  startDate?: string;
  endDate?: string;
  searchTerm?: string;
}): Promise<ActionResult<{ bookings: BookingWithDetails[] }>> {
  try {
    const supabase = await createClient();

    const guard = await guardPermission("bookings.read", "getAllBookings");
    if (!guard.ok) {
      return { success: false, error: guard.error };
    }


    // Build query
    let query = supabase
      .from("bookings")
      .select(
        `
        *,
        vehicle:vehicles(*),
        customer:profiles!bookings_customer_id_fkey(*),
        driver:drivers(*),
        extras:booking_extras(*)
      `,
      )
      .order("created_at", { ascending: false });

    // Apply filters
    if (filters?.status) {
      query = query.eq("status", filters.status);
    }

    if (filters?.customerId) {
      query = query.eq("customer_id", filters.customerId);
    }

    if (filters?.vehicleId) {
      query = query.eq("vehicle_id", filters.vehicleId);
    }

    if (filters?.startDate) {
      query = query.gte("start_date", filters.startDate);
    }

    if (filters?.endDate) {
      query = query.lte("end_date", filters.endDate);
    }

    const { data: bookings, error: bookingsError } = await query;

    if (bookingsError) {
      console.error("Error fetching bookings:", bookingsError);
      return {
        success: false,
        error: "Failed to fetch bookings",
      };
    }

    // Apply search filter on client side if provided
    let filteredBookings = bookings;
    if (filters?.searchTerm && filteredBookings) {
      const searchLower = filters.searchTerm.toLowerCase();
      filteredBookings = filteredBookings.filter((booking: any) => {
        return (
          booking.reference_number?.toLowerCase().includes(searchLower) ||
          booking.customer?.full_name?.toLowerCase().includes(searchLower) ||
          booking.customer?.email?.toLowerCase().includes(searchLower) ||
          `${booking.vehicle?.brand} ${booking.vehicle?.model}`
            .toLowerCase()
            .includes(searchLower)
        );
      });
    }

    return {
      success: true,
      data: { bookings: filteredBookings },
    };
  } catch (error) {
    console.error("Unexpected error in getAllBookings:", error);
    if (error instanceof Error) {
      return {
        success: false,
        error: error.message,
      };
    }
    return {
      success: false,
      error: "An unexpected error occurred while fetching bookings",
    };
  }
}

/**
 * Approve Booking (Admin Only)
 * Approves a pending booking
 * Requirements: 13.5
 */
export async function approveBooking(bookingId: string): Promise<ActionResult> {
  try {
    const supabase = await createClient();

    const guard = await guardPermission("bookings.approve", "approveBooking");
    if (!guard.ok) {
      return { success: false, error: guard.error };
    }


    // Fetch booking
    const { data: booking, error: bookingError } = await supabase
      .from("bookings")
      .select("*")
      .eq("id", bookingId)
      .single<Booking>();

    if (bookingError || !booking) {
      return {
        success: false,
        error: "Booking not found",
      };
    }

    if (booking.status !== "pending") {
      return {
        success: false,
        error: "Only pending bookings can be approved",
      };
    }

    // Approval moves the booking to Awaiting_Payment. Confirmation happens only
    // after a verified payment (Requirements 16.1, 16.2).
    const result = await transitionBooking({
      bookingId,
      toStatus: "awaiting_payment",
      actor: "admin",
      actorId: guard.userId,
      reason: "Approved by admin",
    });

    if (!result.ok) {
      console.error("Error approving booking:", result);
      return {
        success: false,
        error: transitionErrorMessage(result.code, "Failed to approve booking"),
      };
    }

    revalidatePath("/admin/bookings");
    revalidatePath("/dashboard");

    return {
      success: true,
    };
  } catch (error) {
    console.error("Unexpected error in approveBooking:", error);
    if (error instanceof Error) {
      return {
        success: false,
        error: error.message,
      };
    }
    return {
      success: false,
      error: "An unexpected error occurred while approving the booking",
    };
  }
}

/**
 * Admin Cancel Booking
 * Cancels a booking with admin privileges and sends notifications
 * Requirements: 13.6, 13.7
 */
export async function adminCancelBooking(
  bookingId: string,
  reason: string,
): Promise<ActionResult> {
  try {
    const supabase = await createClient();

    const guard = await guardPermission("bookings.cancel", "adminCancelBooking");
    if (!guard.ok) {
      return { success: false, error: guard.error };
    }


    // Fetch booking
    const { data: booking, error: bookingError } = await supabase
      .from("bookings")
      .select("*")
      .eq("id", bookingId)
      .single<Booking>();

    if (bookingError || !booking) {
      return {
        success: false,
        error: "Booking not found",
      };
    }

    if (booking.status === "cancelled") {
      return {
        success: false,
        error: "Booking is already cancelled",
      };
    }

    const result = await transitionBooking({
      bookingId,
      toStatus: "cancelled",
      actor: "admin",
      actorId: guard.userId,
      reason,
    });

    if (!result.ok) {
      console.error("Error cancelling booking:", result);
      return {
        success: false,
        error: transitionErrorMessage(result.code, "Failed to cancel booking"),
      };
    }

    // TODO: Send cancellation notification email/SMS to customer
    // This will be implemented in the notification system tasks

    revalidatePath("/admin/bookings");
    revalidatePath("/dashboard");

    return {
      success: true,
    };
  } catch (error) {
    console.error("Unexpected error in adminCancelBooking:", error);
    if (error instanceof Error) {
      return {
        success: false,
        error: error.message,
      };
    }
    return {
      success: false,
      error: "An unexpected error occurred while cancelling the booking",
    };
  }
}

function transitionErrorMessage(code: string, fallback: string): string {
  switch (code) {
    case "BOOKING_NOT_FOUND":
      return "Booking not found";
    case "INVALID_TRANSITION":
      return "That status change is not permitted for this booking";
    case "VEHICLE_UNAVAILABLE":
      return "Vehicle is no longer available for this booking";
    default:
      return fallback;
  }
}

/**
 * Change Booking Status (Admin Only)
 * Permission-gated status change through transition_booking_tx, which validates
 * the transition and records history. Confirmed is excluded: bookings are
 * confirmed only by the verified payment flow (Requirements 16.1, 16.2).
 * Requirements: 10.2, 10.3, 10.5
 */
export async function changeBookingStatus(
  bookingId: string,
  toStatus: BookingStatusValue,
  reason?: string,
): Promise<ActionResult<{ fromStatus: string; toStatus: string }>> {
  try {
    const guard = await guardPermission("bookings.update", "changeBookingStatus");
    if (!guard.ok) {
      return { success: false, error: guard.error };
    }

    if (toStatus === "confirmed") {
      return {
        success: false,
        error: "Bookings are confirmed only after verified payment",
      };
    }

    const result = await transitionBooking({
      bookingId,
      toStatus,
      actor: "admin",
      actorId: guard.userId,
      reason: reason ?? null,
    });

    if (!result.ok) {
      return {
        success: false,
        error: transitionErrorMessage(result.code, "Failed to change booking status"),
      };
    }

    revalidatePath("/admin/bookings");
    revalidatePath("/dashboard");
    return {
      success: true,
      data: { fromStatus: result.fromStatus, toStatus: result.toStatus },
    };
  } catch (error) {
    console.error("Unexpected error in changeBookingStatus:", error);
    return {
      success: false,
      error: "An unexpected error occurred while changing the booking status",
    };
  }
}

/**
 * Assign Driver to Booking (Admin Only)
 * Assigns a driver to a booking with chauffeur service
 * Requirements: 13.9, 11.6
 */
export async function assignDriver(
  bookingId: string,
  driverId: string,
): Promise<ActionResult> {
  try {
    const supabase = await createClient();

    const guard = await guardPermission("bookings.assign", "assignDriver");
    if (!guard.ok) {
      return { success: false, error: guard.error };
    }


    // Fetch booking
    const { data: booking, error: bookingError } = await supabase
      .from("bookings")
      .select("*, customer:profiles!bookings_customer_id_fkey(*)")
      .eq("id", bookingId)
      .single<Booking>();

    if (bookingError || !booking) {
      return {
        success: false,
        error: "Booking not found",
      };
    }

    if (!booking.chauffeur_requested) {
      return {
        success: false,
        error: "This booking does not have chauffeur service requested",
      };
    }

    // Fetch driver details
    const { data: driver, error: driverError } = await supabase
      .from("drivers")
      .select("*")
      .eq("id", driverId)
      .single();

    if (driverError || !driver) {
      return {
        success: false,
        error: "Driver not found",
      };
    }

    // @ts-ignore - Supabase type inference issue
    if (driver.status !== "available") {
      return {
        success: false,
        error: "Driver is not available",
      };
    }

    // Assign driver to booking
    const { error: updateError } = await supabase
      .from("bookings")
      // @ts-ignore - Supabase type inference issue
      .update({ driver_id: driverId })
      .eq("id", bookingId);

    if (updateError) {
      console.error("Error assigning driver:", updateError);
      return {
        success: false,
        error: "Failed to assign driver",
      };
    }

    // Update driver status to assigned
    const { error: driverUpdateError } = await supabase
      .from("drivers")
      // @ts-ignore - Supabase type inference issue
      .update({ status: "assigned" })
      .eq("id", driverId);

    if (driverUpdateError) {
      console.error("Error updating driver status:", driverUpdateError);
    }

    // TODO: Send SMS to customer with driver details
    // This will be implemented in the SMS notification tasks

    revalidatePath("/admin/bookings");

    return {
      success: true,
    };
  } catch (error) {
    console.error("Unexpected error in assignDriver:", error);
    if (error instanceof Error) {
      return {
        success: false,
        error: error.message,
      };
    }
    return {
      success: false,
      error: "An unexpected error occurred while assigning the driver",
    };
  }
}

/**
 * Get Available Drivers (Admin Only)
 * Retrieves all available drivers for assignment
 * Requirements: 13.9
 */
export async function getAvailableDrivers(): Promise<
  ActionResult<{ drivers: any[] }>
> {
  try {
    const supabase = await createClient();

    const guard = await guardPermission("drivers.read", "getAvailableDrivers");
    if (!guard.ok) {
      return { success: false, error: guard.error };
    }


    // Fetch available drivers
    const { data: drivers, error: driversError } = await supabase
      .from("drivers")
      .select("*")
      .eq("status", "available")
      .order("full_name");

    if (driversError) {
      console.error("Error fetching drivers:", driversError);
      return {
        success: false,
        error: "Failed to fetch drivers",
      };
    }

    return {
      success: true,
      data: { drivers: drivers || [] },
    };
  } catch (error) {
    console.error("Unexpected error in getAvailableDrivers:", error);
    if (error instanceof Error) {
      return {
        success: false,
        error: error.message,
      };
    }
    return {
      success: false,
      error: "An unexpected error occurred while fetching drivers",
    };
  }
}
