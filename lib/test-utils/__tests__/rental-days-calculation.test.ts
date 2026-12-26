/**
 * Property 34: Rental Days Calculation
 *
 * **Validates: Requirements 35.6**
 *
 * For any booking with start date and end date, the number of rental days should
 * equal the difference between end date and start date.
 */

import { describe, it } from "vitest";
import * as fc from "fast-check";
import { dateRangeArbitrary } from "../generators";
import { calculateDaysBetween } from "../helpers";

describe("Property 34: Rental Days Calculation", () => {
  it("should calculate rental days correctly", async () => {
    await fc.assert(
      fc.property(dateRangeArbitrary(), (dates) => {
        const rentalDays = calculateDaysBetween(dates.startDate, dates.endDate);

        // Property: Rental days should be non-negative
        const isNonNegative = rentalDays >= 0;

        // Property: If start and end are the same, rental days should be 0
        const sameDay = dates.startDate.getTime() === dates.endDate.getTime();
        const correctForSameDay = !sameDay || rentalDays === 0;

        return isNonNegative && correctForSameDay;
      }),
      { numRuns: 100 },
    );
  });

  it("should calculate days as end - start", async () => {
    await fc.assert(
      fc.property(dateRangeArbitrary(), (dates) => {
        const calculatedDays = calculateDaysBetween(
          dates.startDate,
          dates.endDate,
        );

        // Manual calculation for verification
        const msPerDay = 1000 * 60 * 60 * 24;
        const start = new Date(dates.startDate).setHours(0, 0, 0, 0);
        const end = new Date(dates.endDate).setHours(0, 0, 0, 0);
        const expectedDays = Math.round((end - start) / msPerDay);

        // Property: Calculated days should match expected days
        return calculatedDays === expectedDays;
      }),
      { numRuns: 100 },
    );
  });

  it("should handle single-day rentals correctly", async () => {
    await fc.assert(
      fc.property(dateRangeArbitrary(), (dates) => {
        // Make start and end the same day
        const singleDayBooking = {
          startDate: dates.startDate,
          endDate: dates.startDate,
        };

        const rentalDays = calculateDaysBetween(
          singleDayBooking.startDate,
          singleDayBooking.endDate,
        );

        // Property: Same day booking should have 0 days difference
        return rentalDays === 0;
      }),
      { numRuns: 100 },
    );
  });

  it("should be consistent regardless of time of day", async () => {
    await fc.assert(
      fc.property(
        dateRangeArbitrary(),
        fc.integer({ min: 0, max: 23 }),
        fc.integer({ min: 0, max: 59 }),
        (dates, hour, minute) => {
          // Set different times on the dates
          const startWithTime = new Date(dates.startDate);
          startWithTime.setHours(hour, minute, 0, 0);

          const endWithTime = new Date(dates.endDate);
          endWithTime.setHours(hour, minute, 0, 0);

          const daysWithTime = calculateDaysBetween(startWithTime, endWithTime);
          const daysWithoutTime = calculateDaysBetween(
            dates.startDate,
            dates.endDate,
          );

          // Property: Time of day should not affect day calculation
          return daysWithTime === daysWithoutTime;
        },
      ),
      { numRuns: 100 },
    );
  });

  it("should calculate multi-day rentals correctly", async () => {
    await fc.assert(
      fc.property(dateRangeArbitrary(), (dates) => {
        const rentalDays = calculateDaysBetween(dates.startDate, dates.endDate);

        // Property: For valid date ranges, days should be >= 0
        const validRange = dates.endDate >= dates.startDate;
        if (validRange) {
          return rentalDays >= 0;
        }
        return true;
      }),
      { numRuns: 100 },
    );
  });
});
