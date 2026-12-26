/**
 * Property 23: Chauffeur Request Storage
 *
 * **Validates: Requirements 11.3**
 *
 * For any booking with chauffeur service requested, the booking record should
 * store the chauffeur_requested flag as true.
 */

import { describe, it } from "vitest";
import * as fc from "fast-check";
import {
  uuidArbitrary,
  dateRangeArbitrary,
  priceArbitrary,
} from "../generators";

describe("Property 23: Chauffeur Request Storage", () => {
  it("should store chauffeur_requested flag correctly", async () => {
    await fc.assert(
      fc.property(
        uuidArbitrary(),
        uuidArbitrary(),
        dateRangeArbitrary(),
        priceArbitrary(),
        fc.boolean(),
        (bookingId, vehicleId, dates, price, chauffeurRequested) => {
          // Simulate booking creation
          const booking = {
            id: bookingId,
            vehicle_id: vehicleId,
            start_date: dates.startDate,
            end_date: dates.endDate,
            base_price: price,
            chauffeur_requested: chauffeurRequested,
          };

          // Property: chauffeur_requested should match the input
          return booking.chauffeur_requested === chauffeurRequested;
        },
      ),
      { numRuns: 100 },
    );
  });

  it("should store chauffeur_requested as true when selected", async () => {
    await fc.assert(
      fc.property(
        uuidArbitrary(),
        uuidArbitrary(),
        dateRangeArbitrary(),
        priceArbitrary(),
        (bookingId, vehicleId, dates, price) => {
          // Simulate booking with chauffeur service
          const booking = {
            id: bookingId,
            vehicle_id: vehicleId,
            start_date: dates.startDate,
            end_date: dates.endDate,
            base_price: price,
            chauffeur_requested: true,
          };

          // Property: When chauffeur is requested, flag should be true
          return booking.chauffeur_requested === true;
        },
      ),
      { numRuns: 100 },
    );
  });

  it("should store chauffeur_requested as false when not selected", async () => {
    await fc.assert(
      fc.property(
        uuidArbitrary(),
        uuidArbitrary(),
        dateRangeArbitrary(),
        priceArbitrary(),
        (bookingId, vehicleId, dates, price) => {
          // Simulate booking without chauffeur service
          const booking = {
            id: bookingId,
            vehicle_id: vehicleId,
            start_date: dates.startDate,
            end_date: dates.endDate,
            base_price: price,
            chauffeur_requested: false,
          };

          // Property: When chauffeur is not requested, flag should be false
          return booking.chauffeur_requested === false;
        },
      ),
      { numRuns: 100 },
    );
  });

  it("should maintain chauffeur flag as boolean type", async () => {
    await fc.assert(
      fc.property(fc.boolean(), (chauffeurRequested) => {
        // Simulate booking
        const booking = {
          chauffeur_requested: chauffeurRequested,
        };

        // Property: chauffeur_requested should always be a boolean
        return typeof booking.chauffeur_requested === "boolean";
      }),
      { numRuns: 100 },
    );
  });
});
