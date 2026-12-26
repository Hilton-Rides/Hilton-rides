/**
 * Vehicle_Details_Page helpers (premium-redesign task 10.1).
 *
 * **Validates: Requirements 19.3, 19.5, 19.6, 13.12**
 */
import { describe, it, expect } from "vitest";
import type { PricingRule } from "@/lib/pricing/types";
import { buildDetailSpecList, buildDurationRates, buildMonthCalendar } from "./detail";

const VEHICLE_ID = "8b0f7c7e-3c1a-4a0e-9d3b-1f2e3d4c5b6a";
const CATEGORY_ID = "11111111-2222-3333-4444-555555555555";

describe("buildDetailSpecList", () => {
  it("lists every specification in canonical order", () => {
    const specs = buildDetailSpecList({
      passengers: 4,
      luggageCapacity: 3,
      transmission: "automatic",
      fuelType: "petrol",
      engine: "3.0 L inline-6",
      driveType: "All-wheel drive",
      airConditioning: true,
    });
    expect(specs.map((s) => s.key)).toEqual([
      "passengers",
      "luggage",
      "transmission",
      "fuel",
      "engine",
      "driveType",
      "airConditioning",
    ]);
    expect(specs.find((s) => s.key === "engine")?.value).toBe("3.0 L inline-6");
  });

  it("omits empty values instead of showing placeholders", () => {
    const specs = buildDetailSpecList({
      passengers: 5,
      luggageCapacity: null,
      transmission: "automatic",
      fuelType: null,
      engine: "  ",
      driveType: null,
      airConditioning: null,
    });
    expect(specs.map((s) => s.key)).toEqual(["passengers", "transmission"]);
  });
});

function rule(overrides: Partial<PricingRule>): PricingRule {
  return {
    id: "r1",
    version: 1,
    scope: "global",
    vehicleId: null,
    categoryId: null,
    serviceType: null,
    unit: "day",
    segment: "base",
    amountKobo: 10_000_00,
    adjustmentPercent: null,
    dateRange: null,
    dayOfWeek: null,
    priority: 0,
    isActive: true,
    ...overrides,
  } as PricingRule;
}

const ctx = {
  vehicleId: VEHICLE_ID,
  categoryId: CATEGORY_ID,
  isSample: false,
  chauffeurAvailable: true,
  pricePerDay: 250_000,
};

describe("buildDurationRates", () => {
  it("selects the most specific base rule per unit", () => {
    const rates = buildDurationRates(
      [
        rule({ id: "g-day", unit: "day", amountKobo: 200_000_00 }),
        rule({ id: "v-day", unit: "day", scope: "vehicle", vehicleId: VEHICLE_ID, amountKobo: 300_000_00 }),
        rule({ id: "c-week", unit: "week", scope: "category", categoryId: CATEGORY_ID, amountKobo: 1_500_000_00 }),
        rule({ id: "hour", unit: "hour", amountKobo: 40_000_00 }),
      ],
      ctx,
    );
    expect(rates).toEqual([
      { unit: "day", label: "Daily", amountNaira: 300_000 },
      { unit: "week", label: "Weekly", amountNaira: 1_500_000 },
      { unit: "hour", label: "Hourly (chauffeur)", amountNaira: 40_000 },
    ]);
  });

  it("falls back to the vehicle's own daily rate when no day rule applies", () => {
    expect(buildDurationRates([], ctx)).toEqual([
      { unit: "day", label: "Daily", amountNaira: 250_000 },
    ]);
  });

  it("ignores inactive rules and rules for other vehicles", () => {
    const rates = buildDurationRates(
      [
        rule({ unit: "month", isActive: false }),
        rule({ unit: "week", scope: "vehicle", vehicleId: "other" }),
      ],
      ctx,
    );
    expect(rates.map((r) => r.unit)).toEqual(["day"]);
  });

  it("lists the hourly rate only for chauffeur vehicles", () => {
    const rates = buildDurationRates([rule({ unit: "hour" })], { ...ctx, chauffeurAvailable: false });
    expect(rates.map((r) => r.unit)).toEqual(["day"]);
  });

  it("returns no rates for sample vehicles (rate on request)", () => {
    expect(buildDurationRates([rule({ unit: "day" })], { ...ctx, isSample: true, pricePerDay: null })).toEqual([]);
  });
});

describe("buildMonthCalendar", () => {
  // 10:00 Lagos on 15 March 2025 (a Saturday).
  const now = new Date("2025-03-15T09:00:00Z");

  it("builds the Lagos month with Monday-first leading blanks", () => {
    const cal = buildMonthCalendar([], now);
    expect(cal.year).toBe(2025);
    expect(cal.month).toBe(3);
    expect(cal.label).toBe("March 2025");
    expect(cal.days).toHaveLength(31);
    // 1 March 2025 is a Saturday: five blanks (Mon-Fri).
    expect(cal.leadingBlanks).toBe(5);
    expect(cal.days.find((d) => d.today)?.date).toBe("2025-03-15");
    expect(cal.days.filter((d) => d.past)).toHaveLength(14);
  });

  it("uses the Lagos date near midnight UTC", () => {
    // 23:30 UTC on 31 March is 00:30 on 1 April in Lagos.
    const cal = buildMonthCalendar([], new Date("2025-03-31T23:30:00Z"));
    expect(cal.month).toBe(4);
    expect(cal.days).toHaveLength(30);
  });

  it("marks every Lagos day an interval overlaps, half-open", () => {
    const cal = buildMonthCalendar(
      [
        // 20 Mar 10:00 to 22 Mar 00:00 Lagos: 20 and 21 only.
        { start: new Date("2025-03-20T09:00:00Z"), end: new Date("2025-03-21T23:00:00Z") },
      ],
      now,
    );
    expect(cal.days.filter((d) => d.unavailable).map((d) => d.date)).toEqual([
      "2025-03-20",
      "2025-03-21",
    ]);
  });
});
