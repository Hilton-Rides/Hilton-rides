import type { ServiceType } from "@/lib/booking/types";
import type { Kobo, PricingRule, RateContext, RateSelection, RuleUnit } from "./types";

const SCOPE_RANK = { vehicle: 3, category: 2, global: 1 } as const;

/** True when the rule's scope target and service type match the request (ignores segment/unit/period). */
export function ruleTargets(
  rule: PricingRule,
  ctx: { vehicleId: string; categoryId: string | null; serviceType: string }
): boolean {
  if (!rule.isActive) return false;
  if (rule.serviceType != null && rule.serviceType !== ctx.serviceType) return false;
  switch (rule.scope) {
    case "vehicle":
      return rule.vehicleId === ctx.vehicleId;
    case "category":
      return ctx.categoryId != null && rule.categoryId === ctx.categoryId;
    default:
      return true;
  }
}

/**
 * Most specific active base rule for the unit: vehicle > category > global, then higher priority,
 * then exact service-type match, then lowest id (so the result is deterministic). (12.3)
 */
export function selectBaseRate(rules: PricingRule[], ctx: RateContext): RateSelection {
  const candidates = rules.filter(
    (r) =>
      r.segment === "base" && r.unit === ctx.unit && r.amountKobo != null && ruleTargets(r, ctx)
  );
  if (candidates.length === 0) return null;
  candidates.sort(
    (a, b) =>
      SCOPE_RANK[b.scope] - SCOPE_RANK[a.scope] ||
      b.priority - a.priority ||
      Number(b.serviceType != null) - Number(a.serviceType != null) ||
      (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
  );
  return candidates[0];
}

const TRANSFER_SERVICES: ReadonlySet<ServiceType> = new Set<ServiceType>([
  "airport_pickup",
  "airport_dropoff",
  "point_to_point",
  "one_way_transfer",
  "round_trip",
  "hotel_pickup",
]);

export interface BaseCalculation {
  unit: RuleUnit;
  amountKobo: Kobo;
  rule: PricingRule;
}

/**
 * Base price for the window. Hourly chauffeur uses the hour rate; transfer services use the fixed
 * transfer rate; everything else uses the lowest applicable of day / week (>= 7 days) / month
 * (>= 30 days) calculations. (12.4-12.6) Returns null when no rule yields a rate. (12.17)
 */
export function computeBase(
  rules: PricingRule[],
  ctx: Omit<RateContext, "unit">,
  billableDays: number,
  hours: number
): BaseCalculation | null {
  const pick = (unit: RuleUnit) => selectBaseRate(rules, { ...ctx, unit });
  const single = (unit: RuleUnit, qty: number): BaseCalculation | null => {
    const rule = pick(unit);
    return rule ? { unit, amountKobo: (rule.amountKobo as number) * qty, rule } : null;
  };

  if (ctx.serviceType === "hourly_chauffeur") {
    return single("hour", Math.max(1, Math.ceil(hours - 1e-9)));
  }
  if (TRANSFER_SERVICES.has(ctx.serviceType)) {
    const transfer = single("fixed_transfer", 1);
    if (transfer) return transfer;
  }

  const options: BaseCalculation[] = [];
  const day = single("day", billableDays);
  if (day) options.push(day);
  if (billableDays >= 7) {
    const week = single("week", Math.ceil(billableDays / 7));
    if (week) options.push(week);
  }
  if (billableDays >= 30) {
    const month = single("month", Math.ceil(billableDays / 30));
    if (month) options.push(month);
  }
  if (options.length === 0) return null;
  return options.reduce((best, o) => (o.amountKobo < best.amountKobo ? o : best));
}
