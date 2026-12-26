/**
 * Tests for Property-Based Testing Generators
 *
 * These tests verify that our generators produce valid data.
 */

import { describe, it, expect } from "vitest";
import * as fc from "fast-check";
import {
  emailArbitrary,
  phoneArbitrary,
  ratingArbitrary,
  vehicleTypeArbitrary,
  bookingReferenceArbitrary,
  dateRangeArbitrary,
  priceArbitrary,
  loyaltyPointsArbitrary,
  gpsCoordinatesArbitrary,
  seasonalMultiplierArbitrary,
  uuidArbitrary,
} from "../generators";
import {
  isValidEmail,
  isValidNigerianPhone,
  isValidBookingReference,
  isValidUUID,
  isInRange,
} from "../helpers";

describe("Generator Tests", () => {
  describe("emailArbitrary", () => {
    it("should generate valid email addresses", async () => {
      await fc.assert(
        fc.property(emailArbitrary(), (email) => {
          return isValidEmail(email);
        }),
        { numRuns: 100 },
      );
    });
  });

  describe("phoneArbitrary", () => {
    it("should generate valid Nigerian phone numbers", async () => {
      await fc.assert(
        fc.property(phoneArbitrary(), (phone) => {
          return isValidNigerianPhone(phone);
        }),
        { numRuns: 100 },
      );
    });
  });

  describe("ratingArbitrary", () => {
    it("should generate ratings between 1 and 5", async () => {
      await fc.assert(
        fc.property(ratingArbitrary(), (rating) => {
          return isInRange(rating, 1, 5);
        }),
        { numRuns: 100 },
      );
    });
  });

  describe("vehicleTypeArbitrary", () => {
    it("should generate valid vehicle types", async () => {
      await fc.assert(
        fc.property(vehicleTypeArbitrary(), (type) => {
          return ["sedan", "suv", "limousine", "luxury"].includes(type);
        }),
        { numRuns: 100 },
      );
    });
  });

  describe("bookingReferenceArbitrary", () => {
    it("should generate valid booking references", async () => {
      await fc.assert(
        fc.property(bookingReferenceArbitrary(), (reference) => {
          return isValidBookingReference(reference);
        }),
        { numRuns: 100 },
      );
    });
  });

  describe("dateRangeArbitrary", () => {
    it("should generate date ranges where end >= start", async () => {
      await fc.assert(
        fc.property(dateRangeArbitrary(), ({ startDate, endDate }) => {
          return endDate >= startDate;
        }),
        { numRuns: 100 },
      );
    });

    it("should generate future dates", async () => {
      await fc.assert(
        fc.property(dateRangeArbitrary(), ({ startDate }) => {
          const today = new Date();
          today.setHours(0, 0, 0, 0);
          return startDate >= today;
        }),
        { numRuns: 100 },
      );
    });
  });

  describe("priceArbitrary", () => {
    it("should generate positive prices", async () => {
      await fc.assert(
        fc.property(priceArbitrary(), (price) => {
          return price > 0;
        }),
        { numRuns: 100 },
      );
    });
  });

  describe("loyaltyPointsArbitrary", () => {
    it("should generate non-negative loyalty points", async () => {
      await fc.assert(
        fc.property(loyaltyPointsArbitrary(), (points) => {
          return points >= 0;
        }),
        { numRuns: 100 },
      );
    });
  });

  describe("gpsCoordinatesArbitrary", () => {
    it("should generate valid GPS coordinates", async () => {
      await fc.assert(
        fc.property(gpsCoordinatesArbitrary(), ({ latitude, longitude }) => {
          return (
            isInRange(latitude, -90, 90) &&
            isInRange(longitude, -180, 180) &&
            !isNaN(latitude) &&
            !isNaN(longitude)
          );
        }),
        { numRuns: 100 },
      );
    });
  });

  describe("seasonalMultiplierArbitrary", () => {
    it("should generate multipliers >= 1.0", async () => {
      await fc.assert(
        fc.property(seasonalMultiplierArbitrary(), (multiplier) => {
          return multiplier >= 1.0 && !isNaN(multiplier);
        }),
        { numRuns: 100 },
      );
    });
  });

  describe("uuidArbitrary", () => {
    it("should generate valid UUIDs", async () => {
      await fc.assert(
        fc.property(uuidArbitrary(), (uuid) => {
          return isValidUUID(uuid);
        }),
        { numRuns: 100 },
      );
    });
  });
});
