/**
 * Server-side validation for the pricing-rule and discount-code admin panels
 * (platform-foundation task 14.3; Requirements 13.3, 13.4, 14.1, 14.2).
 * Pure; no I/O. Returns per-field errors. Money is integer kobo.
 */
import { SERVICE_TYPES } from "@/lib/booking/types";
import type { RuleScope, RuleSegment, RuleUnit } from "./types";

export const PRICING_MANAGE_PERMISSION = "pricing.manage" as const;
export const PROMOTIONS_MANAGE_PERMISSION = "promotions.manage" as const;

export const RULE_SCOPES: readonly RuleScope[] = ["global", "category", "vehicle"];
export const RULE_UNITS: readonly RuleUnit[] = ["hour", "day", "week", "month", "fixed_transfer"];
export const RULE_SEGMENTS: readonly RuleSegment[] = ["base", "seasonal", "weekend", "peak"];

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const CODE_RE = /^[A-Za-z0-9_-]{3,40}$/;
/** Largest kobo amount accepted (safe integer, well inside BIGINT). */
const MAX_KOBO = 100_000_000_000_00; // NGN 100 billion

export type FieldErrors = Record<string, string>;
export type Validated<T> = { ok: true; value: T } | { ok: false; errors: FieldErrors };

// ---------------------------------------------------------------------------
// helpers
// ---------------------------------------------------------------------------

const isBlank = (v: unknown): boolean =>
  v === undefined || v === null || (typeof v === "string" && v.trim() === "");

function toNumber(v: unknown): number {
  if (typeof v === "number") return v;
  if (typeof v === "string" && v.trim() !== "") return Number(v);
  return NaN;
}

function isRealDate(s: string): boolean {
  if (!DATE_RE.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

/** Parses an ISO instant; strings with no zone are read as Africa/Lagos (+01:00). */
export function parseLagosInstant(v: unknown): Date | null {
  if (v instanceof Date) return Number.isNaN(v.getTime()) ? null : v;
  if (typeof v !== "string" || v.trim() === "") return null;
  const s = v.trim();
  const hasZone = /(Z|[+-]\d{2}:?\d{2})$/i.test(s);
  let text = s;
  if (!hasZone) {
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) text = `${s}T00:00:00+01:00`;
    else if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(s)) text = `${s}:00+01:00`;
    else if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?$/.test(s)) text = `${s}+01:00`;
  }
  const d = new Date(text);
  return Number.isNaN(d.getTime()) ? null : d;
}

function checkKobo(
  errors: FieldErrors,
  field: string,
  raw: unknown,
  label: string,
  opts: { min: number },
): number | null {
  const n = toNumber(raw);
  if (!Number.isFinite(n) || !Number.isInteger(n)) {
    errors[field] = `${label} must be a whole number of kobo`;
    return null;
  }
  if (n < opts.min) {
    errors[field] = opts.min > 0 ? `${label} must be at least ${opts.min} kobo` : `${label} cannot be negative`;
    return null;
  }
  if (n > MAX_KOBO) {
    errors[field] = `${label} is too large`;
    return null;
  }
  return n;
}

function checkOptionalPositiveInt(
  errors: FieldErrors,
  field: string,
  raw: unknown,
  label: string,
): number | null {
  if (isBlank(raw)) return null;
  const n = toNumber(raw);
  if (!Number.isInteger(n) || n < 1 || n > 2_147_483_647) {
    errors[field] = `${label} must be a whole number of at least 1, or left empty for no limit`;
    return null;
  }
  return n;
}

function hasAtMostTwoDecimals(n: number): boolean {
  return Math.abs(Math.round(n * 100) - n * 100) < 1e-7;
}

// ---------------------------------------------------------------------------
// pricing rules
// ---------------------------------------------------------------------------

export interface PricingRuleInput {
  scope: RuleScope;
  vehicleId: string | null;
  categoryId: string | null;
  serviceType: string | null;
  unit: RuleUnit;
  segment: RuleSegment;
  amountKobo: number | null;
  adjustmentPercent: number | null;
  /** YYYY-MM-DD, inclusive. */
  dateStart: string | null;
  /** YYYY-MM-DD, exclusive (Postgres `[)`). */
  dateEnd: string | null;
  dayOfWeek: number[] | null;
  priority: number;
  isActive: boolean;
}

export function validatePricingRuleInput(raw: Record<string, unknown>): Validated<PricingRuleInput> {
  const errors: FieldErrors = {};

  const scope = raw.scope as RuleScope;
  if (!RULE_SCOPES.includes(scope)) errors.scope = "Choose global, category or vehicle";

  let vehicleId: string | null = null;
  let categoryId: string | null = null;
  if (scope === "vehicle") {
    if (typeof raw.vehicleId === "string" && UUID_RE.test(raw.vehicleId)) vehicleId = raw.vehicleId;
    else errors.vehicleId = "Select a vehicle for a vehicle-level rule";
  } else if (scope === "category") {
    if (typeof raw.categoryId === "string" && UUID_RE.test(raw.categoryId)) categoryId = raw.categoryId;
    else errors.categoryId = "Select a category for a category-level rule";
  }

  let serviceType: string | null = null;
  if (!isBlank(raw.serviceType)) {
    if ((SERVICE_TYPES as readonly string[]).includes(raw.serviceType as string)) {
      serviceType = raw.serviceType as string;
    } else {
      errors.serviceType = "Unknown service type";
    }
  }

  const unit = raw.unit as RuleUnit;
  if (!RULE_UNITS.includes(unit)) errors.unit = "Choose a billing unit";

  const segment = raw.segment as RuleSegment;
  if (!RULE_SEGMENTS.includes(segment)) errors.segment = "Choose a segment";

  const hasAmount = !isBlank(raw.amountKobo);
  const hasPercent = !isBlank(raw.adjustmentPercent);
  let amountKobo: number | null = null;
  let adjustmentPercent: number | null = null;

  if (segment === "base") {
    if (hasPercent) errors.adjustmentPercent = "A base rate uses an amount, not a percentage";
    if (!hasAmount) errors.amountKobo = "Enter the rate in kobo";
    else amountKobo = checkKobo(errors, "amountKobo", raw.amountKobo, "Rate", { min: 0 });
  } else if (RULE_SEGMENTS.includes(segment)) {
    if (hasAmount === hasPercent) {
      const msg = "Enter either a surcharge amount or a percentage adjustment, not both";
      errors[hasAmount ? "adjustmentPercent" : "amountKobo"] = hasAmount
        ? msg
        : "Enter a surcharge amount (kobo) or a percentage adjustment";
    } else if (hasAmount) {
      amountKobo = checkKobo(errors, "amountKobo", raw.amountKobo, "Surcharge", { min: 0 });
    } else {
      const p = toNumber(raw.adjustmentPercent);
      if (!Number.isFinite(p) || p <= -100 || p > 1000) {
        errors.adjustmentPercent = "Percentage must be greater than -100 and at most 1000";
      } else if (!hasAtMostTwoDecimals(p)) {
        errors.adjustmentPercent = "Percentage allows at most two decimal places";
      } else {
        adjustmentPercent = p;
      }
    }
  }

  // Date range (inclusive start, exclusive end).
  let dateStart: string | null = null;
  let dateEnd: string | null = null;
  if (!isBlank(raw.dateStart)) {
    const s = String(raw.dateStart).trim();
    if (isRealDate(s)) dateStart = s;
    else errors.dateStart = "Enter a valid date (YYYY-MM-DD)";
  }
  if (!isBlank(raw.dateEnd)) {
    const s = String(raw.dateEnd).trim();
    if (isRealDate(s)) dateEnd = s;
    else errors.dateEnd = "Enter a valid date (YYYY-MM-DD)";
  }
  if (dateStart && dateEnd && dateEnd <= dateStart) {
    errors.dateEnd = "End date must be after the start date";
  }
  const hasDates = dateStart !== null || dateEnd !== null;

  // Days of week.
  let dayOfWeek: number[] | null = null;
  if (Array.isArray(raw.dayOfWeek) && raw.dayOfWeek.length > 0) {
    const days = raw.dayOfWeek.map((d) => toNumber(d));
    if (days.some((d) => !Number.isInteger(d) || d < 0 || d > 6)) {
      errors.dayOfWeek = "Days must be 0 (Sunday) to 6 (Saturday)";
    } else {
      dayOfWeek = Array.from(new Set(days)).sort((a, b) => a - b);
    }
  }

  if (segment === "base") {
    if (hasDates) errors.dateStart = "A base rate cannot have a date range; use a seasonal segment";
    if (dayOfWeek) errors.dayOfWeek = "A base rate cannot be limited to days of the week";
  } else if (RULE_SEGMENTS.includes(segment) && !hasDates && !dayOfWeek && !errors.dayOfWeek) {
    errors.dateStart = "Set a date range or days of the week for this segment";
  }

  const priority = isBlank(raw.priority) ? 0 : toNumber(raw.priority);
  if (!Number.isInteger(priority) || Math.abs(priority) > 1_000_000) {
    errors.priority = "Priority must be a whole number";
  }

  const isActive = raw.isActive === undefined ? true : raw.isActive === true;

  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return {
    ok: true,
    value: {
      scope,
      vehicleId,
      categoryId,
      serviceType,
      unit,
      segment,
      amountKobo,
      adjustmentPercent,
      dateStart,
      dateEnd,
      dayOfWeek,
      priority,
      isActive,
    },
  };
}

/** Postgres DATERANGE literal for the validated bounds, or null when both are open. */
export function toDateRangeLiteral(start: string | null, end: string | null): string | null {
  if (!start && !end) return null;
  return `[${start ?? ""},${end ?? ""})`;
}

/** Parses a Postgres DATERANGE text such as `[2025-12-01,2026-01-05)`. */
export function parseDateRangeLiteral(
  v: string | null | undefined,
): { start: string | null; end: string | null } | null {
  if (!v) return null;
  const m = /^[\[(]([^,]*),([^\])]*)[\])]$/.exec(v.trim());
  if (!m) return null;
  const clean = (s: string) => s.replace(/"/g, "").trim() || null;
  return { start: clean(m[1]), end: clean(m[2]) };
}

// ---------------------------------------------------------------------------
// discount codes
// ---------------------------------------------------------------------------

export interface DiscountCodeInput {
  code: string;
  type: "percentage" | "fixed";
  value: number;
  validFrom: Date | null;
  validTo: Date | null;
  minSubtotalKobo: number;
  maxDiscountKobo: number | null;
  totalLimit: number | null;
  perCustomerLimit: number | null;
  appliesTo: { service_types?: string[]; category_ids?: string[] };
  isActive: boolean;
}

export function validateDiscountCodeInput(
  raw: Record<string, unknown>,
  ctx: { currentUsedCount?: number } = {},
): Validated<DiscountCodeInput> {
  const errors: FieldErrors = {};

  const code = typeof raw.code === "string" ? raw.code.trim() : "";
  if (!CODE_RE.test(code)) {
    errors.code = "Code must be 3 to 40 characters: letters, digits, hyphen or underscore";
  }

  const type = raw.type;
  if (type !== "percentage" && type !== "fixed") errors.type = "Choose percentage or fixed";

  let value = 0;
  const v = toNumber(raw.value);
  if (type === "percentage") {
    if (!Number.isFinite(v) || v <= 0 || v > 100) errors.value = "Percentage must be greater than 0 and at most 100";
    else if (!hasAtMostTwoDecimals(v)) errors.value = "Percentage allows at most two decimal places";
    else value = v;
  } else if (type === "fixed") {
    const k = checkKobo(errors, "value", raw.value, "Discount amount", { min: 1 });
    if (k !== null) value = k;
  } else if (isBlank(raw.value)) {
    errors.value = "Enter a value";
  }

  const validFrom = isBlank(raw.validFrom) ? null : parseLagosInstant(raw.validFrom);
  if (!isBlank(raw.validFrom) && !validFrom) errors.validFrom = "Enter a valid date and time";
  const validTo = isBlank(raw.validTo) ? null : parseLagosInstant(raw.validTo);
  if (!isBlank(raw.validTo) && !validTo) errors.validTo = "Enter a valid date and time";
  if (validFrom && validTo && validTo.getTime() <= validFrom.getTime()) {
    errors.validTo = "Valid-to must be after valid-from";
  }

  let minSubtotalKobo = 0;
  if (!isBlank(raw.minSubtotalKobo)) {
    const k = checkKobo(errors, "minSubtotalKobo", raw.minSubtotalKobo, "Minimum subtotal", { min: 0 });
    if (k !== null) minSubtotalKobo = k;
  }

  let maxDiscountKobo: number | null = null;
  if (!isBlank(raw.maxDiscountKobo)) {
    maxDiscountKobo = checkKobo(errors, "maxDiscountKobo", raw.maxDiscountKobo, "Maximum discount", { min: 1 });
  }

  const totalLimit = checkOptionalPositiveInt(errors, "totalLimit", raw.totalLimit, "Total usage limit");
  const perCustomerLimit = checkOptionalPositiveInt(
    errors,
    "perCustomerLimit",
    raw.perCustomerLimit,
    "Per-customer limit",
  );
  if (
    totalLimit !== null &&
    ctx.currentUsedCount !== undefined &&
    totalLimit < ctx.currentUsedCount
  ) {
    errors.totalLimit = `Total limit cannot be below the ${ctx.currentUsedCount} uses already recorded`;
  }
  if (totalLimit !== null && perCustomerLimit !== null && perCustomerLimit > totalLimit) {
    errors.perCustomerLimit = "Per-customer limit cannot exceed the total limit";
  }

  const appliesTo: DiscountCodeInput["appliesTo"] = {};
  if (Array.isArray(raw.serviceTypes) && raw.serviceTypes.length > 0) {
    const list = raw.serviceTypes as unknown[];
    if (list.every((s) => typeof s === "string" && (SERVICE_TYPES as readonly string[]).includes(s))) {
      appliesTo.service_types = Array.from(new Set(list as string[]));
    } else {
      errors.serviceTypes = "Unknown service type";
    }
  }
  if (Array.isArray(raw.categoryIds) && raw.categoryIds.length > 0) {
    const list = raw.categoryIds as unknown[];
    if (list.every((s) => typeof s === "string" && UUID_RE.test(s))) {
      appliesTo.category_ids = Array.from(new Set(list as string[]));
    } else {
      errors.categoryIds = "Invalid category";
    }
  }

  const isActive = raw.isActive === undefined ? true : raw.isActive === true;

  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return {
    ok: true,
    value: {
      code,
      type: type as "percentage" | "fixed",
      value,
      validFrom,
      validTo,
      minSubtotalKobo,
      maxDiscountKobo,
      totalLimit,
      perCustomerLimit,
      appliesTo,
      isActive,
    },
  };
}
