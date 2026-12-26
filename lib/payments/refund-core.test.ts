import { describe, it, expect } from "vitest";
import fc from "fast-check";
import {
  calculateCancellationRefund,
  checkOverRefund,
  isFullyRefunded,
} from "./refund-core";

const now = new Date("2025-01-01T00:00:00Z");
const inDays = (d: number) => new Date(now.getTime() + d * 86_400_000);

describe("calculateCancellationRefund", () => {
  it("refunds 100% more than 7 days out", () => {
    expect(calculateCancellationRefund(100_000, inDays(8), now)).toEqual({
      percentage: 100,
      amountKobo: 100_000,
    });
  });
  it("refunds 50% from 3 to 7 days out", () => {
    expect(calculateCancellationRefund(100_001, inDays(7), now)).toEqual({
      percentage: 50,
      amountKobo: 50_000,
    });
    expect(calculateCancellationRefund(100_000, inDays(3), now).percentage).toBe(50);
  });
  it("refunds nothing under 3 days out", () => {
    expect(calculateCancellationRefund(100_000, inDays(2), now)).toEqual({
      percentage: 0,
      amountKobo: 0,
    });
  });
});

describe("checkOverRefund", () => {
  it("allows a refund up to the remaining amount", () => {
    expect(checkOverRefund({ totalPaidKobo: 1000, activeRefundedKobo: 400, requestedKobo: 600 })).toEqual({ ok: true });
  });
  it("rejects a refund beyond the remaining amount", () => {
    expect(checkOverRefund({ totalPaidKobo: 1000, activeRefundedKobo: 400, requestedKobo: 601 })).toEqual({
      ok: false,
      code: "OVER_REFUND",
      refundableKobo: 600,
    });
  });
  it("rejects zero, negative and fractional amounts", () => {
    for (const requestedKobo of [0, -5, 1.5]) {
      const r = checkOverRefund({ totalPaidKobo: 1000, activeRefundedKobo: 0, requestedKobo });
      expect(r.ok).toBe(false);
    }
  });

  it("property: accepted refunds never push the total past the amount paid", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 10_000_000 }),
        fc.integer({ min: 0, max: 10_000_000 }),
        fc.integer({ min: -10, max: 10_000_000 }),
        (paid, active, requested) => {
          const r = checkOverRefund({ totalPaidKobo: paid, activeRefundedKobo: active, requestedKobo: requested });
          if (r.ok) expect(active + requested).toBeLessThanOrEqual(paid);
        },
      ),
    );
  });
});

describe("isFullyRefunded", () => {
  it("is true only when completed refunds cover a non-zero total", () => {
    expect(isFullyRefunded(1000, 1000)).toBe(true);
    expect(isFullyRefunded(1000, 999)).toBe(false);
    expect(isFullyRefunded(0, 0)).toBe(false);
  });
});
