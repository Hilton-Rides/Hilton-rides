/**
 * Vehicle_Details_Page helpers (Requirements 19.3, 19.5, 19.6, 13.12). Pure.
 *
 * - `buildDetailSpecList`: the specification section, omitting empty values.
 * - `buildDurationRates`: the pricing section, from the Pricing_Engine's
 *   base-rate selection.
 * - `buildMonthCalendar`: the month availability grid in the Business_Locale
 *   time zone, marking days covered by public calendar intervals.
 */
import { selectBaseRate } from "@/lib/pricing/rates";
import type { PricingRule, RuleUnit } from "@/lib/pricing/types";
import type { ServiceType } from "@/lib/booking/types";
import { formatMonthYear } from "@/lib/format/locale";
import { buildSpecList } from "./card";

// ---------------------------------------------------------------------------
// Specifications (Req 19.3)
// ---------------------------------------------------------------------------

export type DetailSpecKey =
  | "passengers"
  | "luggage"
  | "transmission"
  | "fuel"
  | "engine"
  | "driveType"
  | "airConditioning";

export interface DetailSpecItem {
  key: DetailSpecKey;
  label: string;
  value: string;
}

export interface DetailSpecInput {
  passengers: number;
  luggageCapacity: number | null;
  transmission: string;
  fuelType: string | null;
  engine: string | null;
  driveType: string | null;
  airConditioning: boolean | null;
}

const text = (s: string | null | undefined): string | null =>
  typeof s === "string" && s.trim() !== "" ? s.trim() : null;

/**
 * Passenger capacity, luggage capacity, transmission, fuel type, engine,
 * drive type and air conditioning, in that order, omitting every empty value.
 */
export function buildDetailSpecList(specs: DetailSpecInput): DetailSpecItem[] {
  const card = buildSpecList(specs);
  const out: DetailSpecItem[] = card
    .filter((s) => s.key !== "airConditioning")
    .map(({ key, label, value }) => ({ key, label, value }));
  const engine = text(specs.engine);
  if (engine) out.push({ key: "engine", label: "Engine", value: engine });
  const drive = text(specs.driveType);
  if (drive) out.push({ key: "driveType", label: "Drive type", value: drive });
  const ac = card.find((s) => s.key === "airConditioning");
  if (ac) out.push({ key: "airConditioning", label: ac.label, value: ac.value });
  return out;
}

// ---------------------------------------------------------------------------
// Duration rates (Req 19.5, 13.12)
// ---------------------------------------------------------------------------

export type DurationUnit = Extract<RuleUnit, "hour" | "day" | "week" | "month">;

export interface DurationRate {
  unit: DurationUnit;
  label: string;
  /** Rate per unit in Naira. */
  amountNaira: number;
}

/** Service type used to select each duration's base rule. */
const UNIT_SERVICE: Record<DurationUnit, ServiceType> = {
  day: "daily_rental",
  week: "weekly_rental",
  month: "monthly_rental",
  hour: "hourly_chauffeur",
};

const UNIT_LABEL: Record<DurationUnit, string> = {
  day: "Daily",
  week: "Weekly",
  month: "Monthly",
  hour: "Hourly (chauffeur)",
};

const UNIT_ORDER: readonly DurationUnit[] = ["day", "week", "month", "hour"];

export interface DurationRateContext {
  vehicleId: string;
  categoryId: string | null;
  isSample: boolean;
  chauffeurAvailable: boolean;
  /** vehicles.price_per_day, used for the daily rate when no day rule applies. */
  pricePerDay: number | null;
}

/**
 * Daily rate and the duration rates the Pricing_Engine offers for the vehicle.
 * Each unit uses `selectBaseRate` (vehicle > category > global). The daily
 * rate falls back to the vehicle's own rate; other units are listed only when
 * a rule exists. Samples have no rates ("Rate on request"). The hourly rate is
 * listed only for chauffeur vehicles.
 */
export function buildDurationRates(
  rules: readonly PricingRule[],
  ctx: DurationRateContext,
): DurationRate[] {
  if (ctx.isSample) return [];
  const out: DurationRate[] = [];
  for (const unit of UNIT_ORDER) {
    if (unit === "hour" && !ctx.chauffeurAvailable) continue;
    const rule = selectBaseRate([...rules], {
      vehicleId: ctx.vehicleId,
      categoryId: ctx.categoryId,
      serviceType: UNIT_SERVICE[unit],
      unit,
    });
    let amountNaira: number | null =
      rule && typeof rule.amountKobo === "number" && rule.amountKobo > 0
        ? rule.amountKobo / 100
        : null;
    if (
      amountNaira == null &&
      unit === "day" &&
      typeof ctx.pricePerDay === "number" &&
      Number.isFinite(ctx.pricePerDay) &&
      ctx.pricePerDay > 0
    ) {
      amountNaira = ctx.pricePerDay;
    }
    if (amountNaira != null) out.push({ unit, label: UNIT_LABEL[unit], amountNaira });
  }
  return out;
}

// ---------------------------------------------------------------------------
// Month calendar (Req 19.6)
// ---------------------------------------------------------------------------

/**
 * Africa/Lagos is UTC+1 all year (West Africa Time, no daylight saving), so
 * Lagos calendar days are fixed UTC ranges.
 */
const LAGOS_OFFSET_MS = 60 * 60_000;
const DAY_MS = 24 * 3_600_000;

export interface CalendarDay {
  /** Lagos calendar date, YYYY-MM-DD. */
  date: string;
  day: number;
  /** ISO instant of the day's start (Lagos midnight). */
  startIso: string;
  /** Covered, at least in part, by an unavailable interval. */
  unavailable: boolean;
  /** Before today (Lagos). */
  past: boolean;
  today: boolean;
}

export interface CalendarMonth {
  year: number;
  /** 1-12. */
  month: number;
  /** e.g. "March 2025". */
  label: string;
  /** Empty cells before day 1 in a Monday-first week. */
  leadingBlanks: number;
  days: CalendarDay[];
}

export const CALENDAR_WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;

const pad = (n: number) => String(n).padStart(2, "0");

/**
 * The Lagos calendar month containing `now`, with each day marked unavailable
 * when it overlaps any interval (half-open [start, end)).
 */
export function buildMonthCalendar(
  intervals: ReadonlyArray<{ start: Date | string; end: Date | string }>,
  now: Date,
): CalendarMonth {
  const lagosNow = new Date(now.getTime() + LAGOS_OFFSET_MS);
  const year = lagosNow.getUTCFullYear();
  const monthIndex = lagosNow.getUTCMonth();
  const todayDate = lagosNow.getUTCDate();
  const daysInMonth = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
  const firstWeekday = new Date(Date.UTC(year, monthIndex, 1)).getUTCDay(); // 0 = Sunday

  const busy = intervals
    .map((i) => ({ start: new Date(i.start).getTime(), end: new Date(i.end).getTime() }))
    .filter((i) => Number.isFinite(i.start) && Number.isFinite(i.end) && i.end > i.start);

  const days: CalendarDay[] = [];
  for (let d = 1; d <= daysInMonth; d++) {
    const start = Date.UTC(year, monthIndex, d) - LAGOS_OFFSET_MS;
    const end = start + DAY_MS;
    days.push({
      date: `${year}-${pad(monthIndex + 1)}-${pad(d)}`,
      day: d,
      startIso: new Date(start).toISOString(),
      unavailable: busy.some((b) => b.start < end && start < b.end),
      past: d < todayDate,
      today: d === todayDate,
    });
  }

  return {
    year,
    month: monthIndex + 1,
    // Mid-month noon avoids any edge-of-day ambiguity in the label.
    label: formatMonthYear(new Date(Date.UTC(year, monthIndex, 15, 12)).toISOString()),
    leadingBlanks: (firstWeekday + 6) % 7,
    days,
  };
}
