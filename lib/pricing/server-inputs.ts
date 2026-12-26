/**
 * Server-side inputs shared by createBooking and the quote action, so the
 * price a customer sees is produced by exactly the same rules as the price
 * that is booked (Requirements 12.1, 12.2). No I/O; safe to unit test.
 */
import { parseDateRangeLiteral } from "@/lib/pricing/admin-validation";
import type { DiscountCode, PricingRule } from "@/lib/pricing/types";
/**
 * Server-side catalogue of bookable extras, in kobo per unit per billable day.
 * ASSUMPTION: there is no extras table yet, so the prices the booking UI shows
 * (components/customer/booking-step-2-extras.tsx, naira) live here and are the
 * only prices used. The client sends a type and a quantity, never a price.
 */
export const EXTRA_CATALOG: Record<string, { name: string; unitPriceKobo: number; perDay: boolean }> = {
  child_seat: { name: "Child Seat", unitPriceKobo: 2000 * 100, perDay: true },
  insurance: { name: "Premium Insurance", unitPriceKobo: 5000 * 100, perDay: true },
  wifi: { name: "Mobile Wi-Fi", unitPriceKobo: 3000 * 100, perDay: true },
  gps: { name: "GPS Navigation", unitPriceKobo: 2500 * 100, perDay: true },
  phone_charger: { name: "Phone Charger", unitPriceKobo: 1000 * 100, perDay: true },
};

/**
 * ASSUMPTION: 1 loyalty point = 1 naira, matching the existing redemption code
 * (loyalty_discount stored in naira and deducted as `floor(loyalty_discount)`
 * points). Converted to kobo for computeQuote.
 */
export const KOBO_PER_LOYALTY_POINT = 100;


export function mapPricingRule(r: any): PricingRule {
  const range = parseDateRangeLiteral(r.date_range);
  return {
    id: r.id,
    version: r.version,
    scope: r.scope,
    vehicleId: r.vehicle_id,
    categoryId: r.category_id,
    serviceType: r.service_type,
    unit: r.unit,
    segment: r.segment,
    amountKobo: r.amount_kobo == null ? null : Number(r.amount_kobo),
    adjustmentPercent: r.adjustment_percent == null ? null : Number(r.adjustment_percent),
    dateRange: range ? { start: range.start, end: range.end } : null,
    dayOfWeek: r.day_of_week ?? null,
    priority: r.priority,
    isActive: r.is_active,
  };
}

export function mapDiscountCode(r: any): DiscountCode {
  return {
    id: r.id,
    code: String(r.code),
    type: r.type,
    value: Number(r.value),
    validFrom: r.valid_from ? new Date(r.valid_from) : null,
    validTo: r.valid_to ? new Date(r.valid_to) : null,
    minSubtotalKobo: Number(r.min_subtotal_kobo),
    maxDiscountKobo: r.max_discount_kobo == null ? null : Number(r.max_discount_kobo),
    totalLimit: r.total_limit,
    perCustomerLimit: r.per_customer_limit,
    appliesTo: {
      serviceTypes: r.applies_to?.service_types ?? [],
      categoryIds: r.applies_to?.category_ids ?? [],
    },
    usedCount: r.used_count,
    isActive: r.is_active,
  };
}


