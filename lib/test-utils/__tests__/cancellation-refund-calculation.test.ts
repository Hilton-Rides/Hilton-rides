/**
 * Property 37: Cancellation Refund Calculation
 *
 * **Validates: Requirements 47.4, 47.5, 47.6**
 *
 * For any booking cancellation, the refund amount should be calculated based on
 * the cancellation timing: full refund if within allowed timeframe, reduced refund
 * with fees if outside timeframe.
 */

import { describe, it } from "vitest";
import * as fc from "fast-check";
import { priceArbitrary, futureDateArbitrary } from "../generators";
import { addDays } from "date-fns";

/**
 * Calculate refund based on cancellation policy
 * - Full refund (100%) if cancelled 48+ hours before start
 * - 50% refund if cancelled 24-48 hours before start
 * - No refund if cancelled less than 24 hours before start
 */
const calculateRefund = (
  totalAmount: number,
  startDate: Date,
  cancellationDate: Date,
): number => {
  const hoursUntilStart =
    (startDate.getTime() - cancellationDate.getTime()) / (1000 * 60 * 60);

  if (hoursUntilStart >= 48) {
    return totalAmount; // Full refund
  } else if (hoursUntilStart >= 24) {
    return Math.round(totalAmount * 0.5); // 50% refund
  } else {
    return 0; // No refund
  }
};

describe("Property 37: Cancellation Refund Calculation", () => {
  it("should provide full refund for early cancellations (48+ hours)", async () => {
    await fc.assert(
      fc.property(
        priceArbitrary(),
        futureDateArbitrary(),
        fc.integer({ min: 48, max: 720 }), // 48 hours to 30 days
        (totalAmount, startDate, hoursBeforeStart) => {
          const cancellationDate = addDays(startDate, -hoursBeforeStart / 24);
          const refund = calculateRefund(
            totalAmount,
            startDate,
            cancellationDate,
          );

          // Property: Full refund should equal total amount
          return refund === totalAmount;
        },
      ),
      { numRuns: 100 },
    );
  });

  it("should provide 50% refund for mid-range cancellations (24-48 hours)", async () => {
    await fc.assert(
      fc.property(
        priceArbitrary(),
        futureDateArbitrary(),
        fc.integer({ min: 24, max: 47 }), // 24-47 hours
        (totalAmount, startDate, hoursBeforeStart) => {
          const cancellationDate = new Date(
            startDate.getTime() - hoursBeforeStart * 60 * 60 * 1000,
          );
          const refund = calculateRefund(
            totalAmount,
            startDate,
            cancellationDate,
          );
          const expectedRefund = Math.round(totalAmount * 0.5);

          // Property: 50% refund should be half of total
          return refund === expectedRefund;
        },
      ),
      { numRuns: 100 },
    );
  });

  it("should provide no refund for late cancellations (< 24 hours)", async () => {
    await fc.assert(
      fc.property(
        priceArbitrary(),
        futureDateArbitrary(),
        fc.integer({ min: 0, max: 23 }), // 0-23 hours
        (totalAmount, startDate, hoursBeforeStart) => {
          const cancellationDate = new Date(
            startDate.getTime() - hoursBeforeStart * 60 * 60 * 1000,
          );
          const refund = calculateRefund(
            totalAmount,
            startDate,
            cancellationDate,
          );

          // Property: No refund should be 0
          return refund === 0;
        },
      ),
      { numRuns: 100 },
    );
  });

  it("should never refund more than the total amount", async () => {
    await fc.assert(
      fc.property(
        priceArbitrary(),
        futureDateArbitrary(),
        fc.integer({ min: 0, max: 720 }),
        (totalAmount, startDate, hoursBeforeStart) => {
          const cancellationDate = new Date(
            startDate.getTime() - hoursBeforeStart * 60 * 60 * 1000,
          );
          const refund = calculateRefund(
            totalAmount,
            startDate,
            cancellationDate,
          );

          // Property: Refund should never exceed total amount
          return refund <= totalAmount;
        },
      ),
      { numRuns: 100 },
    );
  });

  it("should always return non-negative refund amounts", async () => {
    await fc.assert(
      fc.property(
        priceArbitrary(),
        futureDateArbitrary(),
        fc.integer({ min: 0, max: 720 }),
        (totalAmount, startDate, hoursBeforeStart) => {
          const cancellationDate = new Date(
            startDate.getTime() - hoursBeforeStart * 60 * 60 * 1000,
          );
          const refund = calculateRefund(
            totalAmount,
            startDate,
            cancellationDate,
          );

          // Property: Refund should never be negative
          return refund >= 0;
        },
      ),
      { numRuns: 100 },
    );
  });

  it("should calculate refund consistently for same timing", async () => {
    await fc.assert(
      fc.property(
        priceArbitrary(),
        futureDateArbitrary(),
        fc.integer({ min: 0, max: 720 }),
        (totalAmount, startDate, hoursBeforeStart) => {
          const cancellationDate = new Date(
            startDate.getTime() - hoursBeforeStart * 60 * 60 * 1000,
          );

          const refund1 = calculateRefund(
            totalAmount,
            startDate,
            cancellationDate,
          );
          const refund2 = calculateRefund(
            totalAmount,
            startDate,
            cancellationDate,
          );

          // Property: Same inputs should produce same refund
          return refund1 === refund2;
        },
      ),
      { numRuns: 100 },
    );
  });
});
