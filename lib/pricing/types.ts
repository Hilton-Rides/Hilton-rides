/**
 * Pricing domain types (pure; no I/O). Money is integer kobo everywhere.
 * Shapes mirror supabase/migrations/010_pricing.sql.
 */
import type { ServiceType } from "@/lib/booking/types";
import type { SystemSettings } from "@/lib/settings/definitions";

/** Integer kobo. */
export type Kobo = number;

export type RuleScope = "global" | "category" | "vehicle";
export type RuleUnit = "hour" | "day" | "week" | "month" | "fixed_transfer";
export type RuleSegment = "base" | "seasonal" | "weekend" | "peak";

/** Lagos calendar dates (YYYY-MM-DD). `start` inclusive, `end` exclusive (Postgres `[)`). */
export interface DateRange {
  start: string | null;
  end: string | null;
}

export interface PricingRule {
  id: string;
  version: number;
  scope: RuleScope;
  vehicleId: string | null;
  categoryId: string | null;
  serviceType: string | null;
  unit: RuleUnit;
  segment: RuleSegment;
  /** Base: the rate. Other segments: a fixed per-unit surcharge. */
  amountKobo: Kobo | null;
  /** Non-base segments: percentage of the unit's base amount (may be negative). */
  adjustmentPercent: number | null;
  dateRange: DateRange | null;
  /** 0 = Sunday .. 6 = Saturday (Lagos). */
  dayOfWeek: number[] | null;
  priority: number;
  isActive: boolean;
}

export interface RateContext {
  vehicleId: string;
  categoryId: string | null;
  serviceType: ServiceType;
  unit: RuleUnit;
}

export type RateSelection = PricingRule | null;

/** One billable day with the base amount allocated to it. */
export interface BillableUnit {
  index: number;
  /** Lagos date, YYYY-MM-DD. */
  date: string;
  dayOfWeek: number;
  baseKobo: Kobo;
}

export type LineItemKind =
  | "period_adjustment"
  | "chauffeur"
  | "extra"
  | "tax"
  | "security_deposit";

export interface LineItem {
  kind: LineItemKind;
  label: string;
  amountKobo: Kobo;
  quantity?: number;
  ruleId?: string;
  ruleVersion?: number;
}

export interface QuoteExtra {
  id: string;
  name: string;
  unitPriceKobo: Kobo;
  quantity: number;
  perDay: boolean;
}

export type DiscountType = "percentage" | "fixed";

export interface DiscountCode {
  id: string;
  code: string;
  type: DiscountType;
  /** percentage: 0 < value <= 100. fixed: whole kobo. */
  value: number;
  validFrom: Date | null;
  validTo: Date | null;
  minSubtotalKobo: Kobo;
  maxDiscountKobo: Kobo | null;
  totalLimit: number | null;
  perCustomerLimit: number | null;
  appliesTo: { serviceTypes?: string[]; categoryIds?: string[] };
  usedCount: number;
  isActive: boolean;
}

export type DiscountRejectionCode =
  | "CODE_INACTIVE"
  | "CODE_NOT_YET_VALID"
  | "CODE_EXPIRED"
  | "CODE_EXHAUSTED"
  | "CODE_BELOW_MINIMUM"
  | "CODE_NOT_APPLICABLE"
  | "CODE_CUSTOMER_LIMIT";

export interface DiscountContext {
  now: Date;
  serviceType: string;
  categoryId: string | null;
  /** Uses of this code already held by the customer (non-released reservations). */
  customerUses: number;
}

export type DiscountResult =
  | { ok: true; discountKobo: Kobo }
  | { ok: false; code: DiscountRejectionCode; message: string };

export interface QuoteInput {
  vehicleId: string;
  categoryId: string | null;
  serviceType: ServiceType;
  pickupAt: Date;
  returnAt: Date;
  /** Configured chauffeur fee for the window (kobo); used when the service type needs a chauffeur. */
  chauffeurFeeKobo?: Kobo;
  extras?: QuoteExtra[];
  discountCode?: DiscountCode | null;
  /** Uses of the code already held by this customer. */
  customerCodeUses?: number;
  /** Loyalty credit the customer asks to redeem, converted to kobo by the caller. */
  loyaltyRedeemKobo?: Kobo;
  /** Customer's current loyalty balance in kobo; redemption is limited to it. */
  loyaltyBalanceKobo?: Kobo;
  /** Evaluation time for discount validity. */
  now: Date;
}

export type QuoteSettings = Pick<
  SystemSettings,
  "taxRatePercent" | "defaultSecurityDeposit" | "depositPercentage" | "paymentPlan" | "graceMinutes"
>;

export interface RuleRef {
  id: string;
  version: number;
}

export interface Quote {
  currency: "NGN";
  billableDays: number;
  baseUnit: RuleUnit;
  baseKobo: Kobo;
  /** Additive items (adjustments, chauffeur, extras) followed by tax and security deposit display lines. */
  lineItems: LineItem[];
  /** base + additive items. */
  subtotalKobo: Kobo;
  discountKobo: Kobo;
  discountCodeId: string | null;
  loyaltyDiscountKobo: Kobo;
  /** subtotal - discount - loyalty. */
  taxableKobo: Kobo;
  taxKobo: Kobo;
  /** Rental total: base + items - discount - loyalty + tax. Excludes the security deposit. */
  totalKobo: Kobo;
  securityDepositKobo: Kobo;
  /** Amount due now under the configured payment plan (excludes the security deposit). */
  amountDueNowKobo: Kobo;
  ruleRefs: RuleRef[];
}

export type QuoteErrorCode =
  | "PRICING_UNAVAILABLE"
  | "INVALID_WINDOW"
  | "INVALID_INPUT"
  | DiscountRejectionCode;

export type QuoteResult =
  | { ok: true; quote: Quote }
  | { ok: false; error: { code: QuoteErrorCode; message: string } };

export const PRICING_UNAVAILABLE_MESSAGE = "Pricing unavailable, please contact us.";
