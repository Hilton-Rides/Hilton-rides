import { describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS } from "@/lib/settings/definitions";
import { applyDiscountCode, computeQuote, round2, selectBaseRate, type DiscountCode, type PricingRule } from "./index";

const rule = (o: Partial<PricingRule>): PricingRule => ({
  id: "r1", version: 1, scope: "global", vehicleId: null, categoryId: null, serviceType: null,
  unit: "day", segment: "base", amountKobo: 10_000_00, adjustmentPercent: null, dateRange: null,
  dayOfWeek: null, priority: 0, isActive: true, ...o,
});
const input = (days: number) => ({
  vehicleId: "v", categoryId: "c", serviceType: "daily_rental" as const,
  pickupAt: new Date("2025-01-06T09:00:00Z"), // Monday
  returnAt: new Date(Date.UTC(2025, 0, 6 + days, 9)), now: new Date("2025-01-01T00:00:00Z"),
});
const settings = { ...DEFAULT_SETTINGS, taxRatePercent: 7.5, defaultSecurityDeposit: 50_000_00, paymentPlan: "full" as const };
const code = (o: Partial<DiscountCode> = {}): DiscountCode => ({
  id: "d", code: "X", type: "percentage", value: 10, validFrom: null, validTo: null, minSubtotalKobo: 0,
  maxDiscountKobo: null, totalLimit: null, perCustomerLimit: null, appliesTo: {}, usedCount: 0, isActive: true, ...o,
});

describe("pricing", () => {
  it("round2 is half-up", () => {
    expect(round2(2.5)).toBe(3);
    expect(round2(0.4)).toBe(0);
  });

  it("selects vehicle over category over global, then priority", () => {
    const rules = [
      rule({ id: "g", priority: 9 }),
      rule({ id: "c", scope: "category", categoryId: "c" }),
      rule({ id: "v1", scope: "vehicle", vehicleId: "v", priority: 1 }),
      rule({ id: "v2", scope: "vehicle", vehicleId: "v", priority: 5 }),
    ];
    expect(selectBaseRate(rules, { vehicleId: "v", categoryId: "c", serviceType: "daily_rental", unit: "day" })?.id).toBe("v2");
  });

  it("computes total = base + items - discount + tax and excludes deposit", () => {
    const r = computeQuote(input(2), [rule({})], settings);
    if (!r.ok) throw new Error("expected ok");
    expect(r.quote.baseKobo).toBe(20_000_00);
    expect(r.quote.taxKobo).toBe(1_500_00);
    expect(r.quote.totalKobo).toBe(21_500_00);
    expect(r.quote.securityDepositKobo).toBe(50_000_00);
  });

  it("charges the cheaper weekly tier at 7+ days", () => {
    const rules = [rule({}), rule({ id: "w", unit: "week", amountKobo: 50_000_00 })];
    const r = computeQuote(input(7), rules, settings);
    if (!r.ok) throw new Error("expected ok");
    expect(r.quote.baseKobo).toBe(50_000_00);
  });

  it("applies weekend adjustment only to units inside the period", () => {
    const wk = rule({ id: "we", segment: "weekend", amountKobo: 2_000_00, dayOfWeek: [0, 6] });
    const r = computeQuote(input(7), [rule({}), wk], settings);
    if (!r.ok) throw new Error("expected ok");
    const item = r.quote.lineItems.find((i) => i.ruleId === "we");
    expect(item?.amountKobo).toBe(4_000_00); // one Sat + one Sun
  });

  it("rejects when no base rate exists", () => {
    const r = computeQuote(input(1), [], settings);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error.code).toBe("PRICING_UNAVAILABLE");
  });

  it("caps discount and rejects invalid codes", () => {
    const ctx = { now: new Date("2025-01-01"), serviceType: "daily_rental", categoryId: "c", customerUses: 0 };
    expect(applyDiscountCode(100_00, code({ type: "fixed", value: 500_00 }), ctx)).toEqual({ ok: true, discountKobo: 100_00 });
    expect(applyDiscountCode(100_00, code({ maxDiscountKobo: 5_00 }), ctx)).toEqual({ ok: true, discountKobo: 5_00 });
    const bad = applyDiscountCode(100_00, code({ totalLimit: 1, usedCount: 1 }), ctx);
    expect(bad.ok === false && bad.code).toBe("CODE_EXHAUSTED");
  });
});
