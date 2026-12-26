import { allocate, percentOf } from "./money";
import type { BillableUnit, DateRange, LineItem, PricingRule } from "./types";

const LAGOS_OFFSET_MS = 60 * 60 * 1000; // Africa/Lagos is UTC+1, no DST.
const DAY_MS = 24 * 60 * 60 * 1000;

/** Split a base amount across `billableDays` units dated from the Lagos pickup date. */
export function buildBillableUnits(
  pickupAt: Date,
  billableDays: number,
  baseKobo: number
): BillableUnit[] {
  const parts = allocate(baseKobo, billableDays);
  return parts.map((part, index) => {
    const lagos = new Date(pickupAt.getTime() + index * DAY_MS + LAGOS_OFFSET_MS);
    return {
      index,
      date: lagos.toISOString().slice(0, 10),
      dayOfWeek: lagos.getUTCDay(),
      baseKobo: part,
    };
  });
}

function inRange(date: string, range: DateRange): boolean {
  if (range.start != null && date < range.start) return false;
  if (range.end != null && date >= range.end) return false;
  return true;
}

function unitMatches(unit: BillableUnit, rule: PricingRule): boolean {
  if (rule.dateRange == null && rule.dayOfWeek == null) return false;
  if (rule.dateRange && !inRange(unit.date, rule.dateRange)) return false;
  if (rule.dayOfWeek && !rule.dayOfWeek.includes(unit.dayOfWeek)) return false;
  return true;
}

/**
 * One line item per matching seasonal/weekend/peak rule, charged only on the billable units that
 * fall inside the rule's period (12.7). Percent adjustments apply to that unit's base amount.
 * Line items are never negative (12.14): a rule whose net effect is a reduction is clamped to 0
 * and omitted. Rules must already be filtered to the request's vehicle/category/service type.
 */
export function applyPeriodAdjustments(units: BillableUnit[], rules: PricingRule[]): LineItem[] {
  const ordered = rules
    .filter((r) => r.isActive && r.segment !== "base")
    .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const items: LineItem[] = [];
  for (const rule of ordered) {
    const matched = units.filter((u) => unitMatches(u, rule));
    if (matched.length === 0) continue;
    let amount = 0;
    for (const u of matched) {
      amount +=
        rule.amountKobo != null
          ? rule.amountKobo
          : percentOf(u.baseKobo, rule.adjustmentPercent ?? 0);
    }
    if (amount <= 0) continue;
    items.push({
      kind: "period_adjustment",
      label: `${rule.segment} adjustment`,
      amountKobo: amount,
      quantity: matched.length,
      ruleId: rule.id,
      ruleVersion: rule.version,
    });
  }
  return items;
}
