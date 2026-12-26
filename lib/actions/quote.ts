/**
 * Quote Server Actions
 *
 * The booking wizard shows only what these actions return. All price maths is
 * done by `computeQuote` on the server with the same rules and inputs that
 * `createBooking` uses, so the figure displayed is the figure booked
 * (Requirements 12.1, 12.2). Nothing here is persisted.
 */

"use server";

import { createClient } from "@/lib/supabase/server";
import { createServiceRoleClient } from "@/lib/supabase/service";
import { loadSystemSettings } from "@/lib/settings/server";
import { toBookingSettings } from "@/lib/settings/definitions";
import { validateBookingRequest } from "@/lib/booking";
import { SERVICE_TYPES, type ServiceType } from "@/lib/booking/types";
import { computeQuote, type DiscountCode, type Quote } from "@/lib/pricing";
import {
  EXTRA_CATALOG,
  KOBO_PER_LOYALTY_POINT,
  mapDiscountCode,
  mapPricingRule,
} from "@/lib/pricing/server-inputs";

export interface QuoteRequest {
  vehicleId: string;
  serviceType: ServiceType;
  /** ISO instants. */
  pickupAt: string;
  returnAt: string;
  extras?: Array<{ extraType: string; quantity: number }>;
  discountCode?: string | null;
  redeemLoyaltyPoints?: number;
}

export type QuoteActionResult =
  | { ok: true; quote: Quote }
  | { ok: false; code: string; message: string };

export interface ExtraOption {
  type: string;
  name: string;
  unitPriceKobo: number;
  perDay: boolean;
}

/** Field errors that depend on details collected later in the wizard. */
const DEFERRED_CODES = new Set([
  "PICKUP_LOCATION_REQUIRED",
  "DROPOFF_LOCATION_REQUIRED",
  "FLIGHT_NUMBER_REQUIRED",
  "FLIGHT_ARRIVAL_REQUIRED",
]);

const fail = (code: string, message: string): QuoteActionResult => ({ ok: false, code, message });

/** Extras on offer with their server-side unit prices (display only). */
export async function getExtrasCatalog(): Promise<ExtraOption[]> {
  return Object.entries(EXTRA_CATALOG).map(([type, e]) => ({
    type,
    name: e.name,
    unitPriceKobo: e.unitPriceKobo,
    perDay: e.perDay,
  }));
}

/**
 * Quote for a booking request. Works for signed-in customers and guests; a
 * signed-in customer's loyalty balance limits redemption.
 */
export async function getBookingQuote(input: QuoteRequest): Promise<QuoteActionResult> {
  try {
    const pickupAt = new Date(input?.pickupAt);
    const returnAt = new Date(input?.returnAt);
    if (
      !input?.vehicleId ||
      typeof input.vehicleId !== "string" ||
      Number.isNaN(pickupAt.getTime()) ||
      Number.isNaN(returnAt.getTime())
    ) {
      return fail("INVALID_INPUT", "Choose a vehicle, pickup time and return time.");
    }
    if (!(SERVICE_TYPES as readonly string[]).includes(input.serviceType)) {
      return fail("INVALID_INPUT", "Select a valid service type.");
    }

    const extrasInput = input.extras ?? [];
    const seen = new Set<string>();
    for (const e of extrasInput) {
      if (
        !EXTRA_CATALOG[e?.extraType] ||
        !Number.isInteger(e.quantity) ||
        e.quantity < 1 ||
        e.quantity > 20 ||
        seen.has(e.extraType)
      ) {
        return fail("INVALID_INPUT", "Invalid extras selection.");
      }
      seen.add(e.extraType);
    }
    const redeemPoints = input.redeemLoyaltyPoints ?? 0;
    if (!Number.isInteger(redeemPoints) || redeemPoints < 0) {
      return fail("INVALID_INPUT", "Invalid loyalty points amount.");
    }

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    const service = createServiceRoleClient() as any;
    const now = new Date();
    const [systemSettings, vehicleRes, profileRes, rulesRes, feeRes] = await Promise.all([
      loadSystemSettings(),
      service
        .from("vehicles")
        .select("id, category_id, chauffeur_available, self_drive_available, is_sample")
        .eq("id", input.vehicleId)
        .maybeSingle(),
      user
        ? service.from("profiles").select("loyalty_points").eq("id", user.id).maybeSingle()
        : Promise.resolve({ data: null }),
      service.from("pricing_rules").select("*").eq("is_active", true),
      service.from("system_settings").select("value").eq("key", "chauffeur_fee_kobo").maybeSingle(),
    ]);

    const vehicle = vehicleRes.data;
    if (vehicleRes.error || !vehicle) return fail("VEHICLE_NOT_FOUND", "Vehicle not found.");
    if (rulesRes.error) return fail("INTERNAL_ERROR", "Could not price this booking. Please try again.");

    // Window rules (lead time, hourly minimum, maximum length, vehicle fit).
    const validation = validateBookingRequest(
      { serviceType: input.serviceType, pickupAt, returnAt },
      {
        selfDriveAvailable: vehicle.self_drive_available !== false,
        chauffeurAvailable: vehicle.chauffeur_available !== false,
        isSample: vehicle.is_sample === true,
      },
      toBookingSettings(systemSettings),
      now,
    );
    const blocking = validation.errors.filter((e) => !DEFERRED_CODES.has(e.code));
    if (blocking.length > 0) return fail("VALIDATION_FAILED", blocking[0].message);

    let discountCode: DiscountCode | null = null;
    let customerCodeUses = 0;
    const codeText = input.discountCode?.trim();
    if (codeText) {
      const { data: codeRow } = await service
        .from("discount_codes")
        .select("*")
        .eq("code", codeText)
        .maybeSingle();
      if (!codeRow) return fail("CODE_INVALID", "This discount code is not valid.");
      discountCode = mapDiscountCode(codeRow);
      if (!user && discountCode.perCustomerLimit !== null) {
        return fail("CODE_INVALID", "Please sign in to use this discount code.");
      }
      if (user) {
        const { count } = await service
          .from("discount_code_reservations")
          .select("id", { count: "exact", head: true })
          .eq("code_id", discountCode.id)
          .eq("customer_id", user.id)
          .eq("released", false);
        customerCodeUses = count ?? 0;
      }
    }

    const configuredFee = Number(feeRes?.data?.value);
    const chauffeurFeeKobo = Number.isInteger(configuredFee) && configuredFee > 0 ? configuredFee : 0;
    const loyaltyBalanceKobo = Math.max(0, Number(profileRes?.data?.loyalty_points ?? 0)) * KOBO_PER_LOYALTY_POINT;

    const result = computeQuote(
      {
        vehicleId: vehicle.id,
        categoryId: vehicle.category_id ?? null,
        serviceType: input.serviceType,
        pickupAt,
        returnAt,
        chauffeurFeeKobo,
        extras: extrasInput.map((e) => ({
          id: e.extraType,
          name: EXTRA_CATALOG[e.extraType].name,
          unitPriceKobo: EXTRA_CATALOG[e.extraType].unitPriceKobo,
          quantity: e.quantity,
          perDay: EXTRA_CATALOG[e.extraType].perDay,
        })),
        discountCode,
        customerCodeUses,
        loyaltyRedeemKobo: redeemPoints * KOBO_PER_LOYALTY_POINT,
        loyaltyBalanceKobo,
        now,
      },
      (rulesRes.data ?? []).map(mapPricingRule),
      systemSettings,
    );
    if (!result.ok) return fail(result.error.code, result.error.message);
    return { ok: true, quote: result.quote };
  } catch (error) {
    console.error("Unexpected error in getBookingQuote:", error);
    return fail("INTERNAL_ERROR", "Could not price this booking. Please try again.");
  }
}

/** Whether guests may check out without an account (drives the wizard's contact form). */
export async function getGuestCheckoutEnabled(): Promise<boolean> {
  try {
    return (await loadSystemSettings()).guestCheckoutEnabled;
  } catch {
    return false;
  }
}
