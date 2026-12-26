import { describe, expect, it } from "vitest";
import {
  parseDateRangeLiteral,
  toDateRangeLiteral,
  validateDiscountCodeInput,
  validatePricingRuleInput,
} from "./admin-validation";

const base = { scope: "global", unit: "day", segment: "base", amountKobo: 5000000, priority: 0 };

describe("validatePricingRuleInput", () => {
  it("accepts a global base rate", () => {
    const r = validatePricingRuleInput(base);
    expect(r.ok).toBe(true);
  });

  it("rejects fractional kobo and negative amounts", () => {
    const a = validatePricingRuleInput({ ...base, amountKobo: 10.5 });
    const b = validatePricingRuleInput({ ...base, amountKobo: -1 });
    expect(!a.ok && a.errors.amountKobo).toBeTruthy();
    expect(!b.ok && b.errors.amountKobo).toBeTruthy();
  });

  it("requires a target for vehicle scope", () => {
    const r = validatePricingRuleInput({ ...base, scope: "vehicle" });
    expect(!r.ok && r.errors.vehicleId).toBeTruthy();
  });

  it("requires a period for non-base segments and a valid date range", () => {
    const none = validatePricingRuleInput({ ...base, segment: "peak" });
    expect(!none.ok && none.errors.dateStart).toBeTruthy();
    const bad = validatePricingRuleInput({
      ...base,
      segment: "seasonal",
      dateStart: "2025-12-10",
      dateEnd: "2025-12-01",
    });
    expect(!bad.ok && bad.errors.dateEnd).toBeTruthy();
  });

  it("requires exactly one of amount or percent for non-base segments", () => {
    const both = validatePricingRuleInput({
      ...base,
      segment: "weekend",
      dayOfWeek: [5, 6],
      adjustmentPercent: 10,
    });
    expect(both.ok).toBe(false);
    const pct = validatePricingRuleInput({
      ...base,
      segment: "weekend",
      dayOfWeek: [5, 6],
      amountKobo: "",
      adjustmentPercent: 10,
    });
    expect(pct.ok).toBe(true);
    const low = validatePricingRuleInput({
      ...base,
      segment: "weekend",
      dayOfWeek: [5],
      amountKobo: "",
      adjustmentPercent: -100,
    });
    expect(low.ok).toBe(false);
  });
});

describe("validateDiscountCodeInput", () => {
  const ok = { code: "Summer25", type: "percentage", value: 10 };

  it("accepts a percentage code", () => {
    expect(validateDiscountCodeInput(ok).ok).toBe(true);
  });

  it("rejects percent outside (0, 100] and fractional fixed kobo", () => {
    const p = validateDiscountCodeInput({ ...ok, value: 101 });
    const f = validateDiscountCodeInput({ ...ok, type: "fixed", value: 99.5 });
    expect(!p.ok && p.errors.value).toBeTruthy();
    expect(!f.ok && f.errors.value).toBeTruthy();
  });

  it("rejects bad codes and inverted validity", () => {
    const r = validateDiscountCodeInput({
      ...ok,
      code: "a b",
      validFrom: "2026-02-01T00:00",
      validTo: "2026-01-01T00:00",
    });
    expect(!r.ok && r.errors.code).toBeTruthy();
    expect(!r.ok && r.errors.validTo).toBeTruthy();
  });

  it("does not allow a total limit below recorded uses", () => {
    const r = validateDiscountCodeInput({ ...ok, totalLimit: 3 }, { currentUsedCount: 5 });
    expect(!r.ok && r.errors.totalLimit).toBeTruthy();
  });
});

describe("date range literals", () => {
  it("round-trips", () => {
    const lit = toDateRangeLiteral("2025-12-01", "2026-01-05");
    expect(lit).toBe("[2025-12-01,2026-01-05)");
    expect(parseDateRangeLiteral(lit)).toEqual({ start: "2025-12-01", end: "2026-01-05" });
    expect(toDateRangeLiteral(null, null)).toBeNull();
  });
});
