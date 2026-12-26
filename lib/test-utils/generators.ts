/**
 * Property-Based Testing Generators
 *
 * This file contains fast-check generators for common data types used in the Hilton-Rides platform.
 * These generators create random but valid test data for property-based tests.
 */

import * as fc from "fast-check";
import { addDays, addMonths, startOfDay } from "date-fns";

/**
 * Generates a valid email address
 */
export const emailArbitrary = () =>
  fc
    .tuple(
      fc.stringMatching(/^[a-z0-9]{3,10}$/),
      fc.constantFrom("gmail.com", "yahoo.com", "outlook.com", "example.com"),
    )
    .map(([name, domain]) => `${name}@${domain}`);

/**
 * Generates a valid Nigerian phone number
 */
export const phoneArbitrary = () =>
  fc.stringMatching(/^(\+234|0)[789][01]\d{8}$/);

/**
 * Generates a future date (for bookings)
 */
export const futureDateArbitrary = () =>
  fc
    .integer({ min: 1, max: 365 })
    .map((days) => startOfDay(addDays(new Date(), days)));

/**
 * Generates a date range (start and end dates)
 */
export const dateRangeArbitrary = () =>
  fc
    .tuple(futureDateArbitrary(), fc.integer({ min: 1, max: 30 }))
    .map(([startDate, duration]) => ({
      startDate,
      endDate: addDays(startDate, duration),
    }));

/**
 * Generates a valid booking reference number
 */
export const bookingReferenceArbitrary = () =>
  fc.stringMatching(/^HR-[A-Z0-9]{8}$/);

/**
 * Generates a valid vehicle type
 */
export const vehicleTypeArbitrary = () =>
  fc.constantFrom("sedan", "suv", "limousine", "luxury");

/**
 * Generates a valid transmission type
 */
export const transmissionArbitrary = () =>
  fc.constantFrom("automatic", "manual");

/**
 * Generates a valid vehicle brand
 */
export const vehicleBrandArbitrary = () =>
  fc.constantFrom(
    "Mercedes-Benz",
    "BMW",
    "Audi",
    "Lexus",
    "Range Rover",
    "Porsche",
    "Bentley",
    "Rolls-Royce",
  );

/**
 * Generates a positive price (in Naira)
 */
export const priceArbitrary = () => fc.integer({ min: 50000, max: 1000000 });

/**
 * Generates a valid passenger capacity
 */
export const passengerCapacityArbitrary = () => fc.integer({ min: 2, max: 8 });

/**
 * Generates a valid review rating (1-5)
 */
export const ratingArbitrary = () => fc.integer({ min: 1, max: 5 });

/**
 * Generates a valid loyalty points amount
 */
export const loyaltyPointsArbitrary = () => fc.integer({ min: 0, max: 100000 });

/**
 * Generates a valid loyalty tier
 */
export const loyaltyTierArbitrary = () =>
  fc.constantFrom("bronze", "silver", "gold", "platinum");

/**
 * Generates a valid booking status
 */
export const bookingStatusArbitrary = () =>
  fc.constantFrom("pending", "confirmed", "active", "completed", "cancelled");

/**
 * Generates a valid user role
 */
export const userRoleArbitrary = () => fc.constantFrom("customer", "admin");

/**
 * Generates GPS coordinates (latitude, longitude)
 */
export const gpsCoordinatesArbitrary = () =>
  fc.record({
    latitude: fc.double({ min: -90, max: 90, noNaN: true }),
    longitude: fc.double({ min: -180, max: 180, noNaN: true }),
  });

/**
 * Generates a valid seasonal pricing multiplier
 */
export const seasonalMultiplierArbitrary = () =>
  fc.double({ min: 1.0, max: 3.0, noNaN: true });

/**
 * Generates a valid UUID v4
 */
export const uuidArbitrary = () => fc.uuid();

/**
 * Generates a valid vehicle object
 */
export const vehicleArbitrary = () =>
  fc.record({
    id: uuidArbitrary(),
    brand: vehicleBrandArbitrary(),
    model: fc.string({ minLength: 2, maxLength: 30 }),
    year: fc.integer({ min: 2020, max: 2025 }),
    type: vehicleTypeArbitrary(),
    passengers: passengerCapacityArbitrary(),
    transmission: transmissionArbitrary(),
    price_per_day: priceArbitrary(),
    is_available: fc.boolean(),
    is_featured: fc.boolean(),
  });

/**
 * Generates a valid booking extras type
 */
export const bookingExtraTypeArbitrary = () =>
  fc.constantFrom("child_seat", "insurance", "wifi", "gps", "phone_charger");

/**
 * Generates a valid booking extra
 */
export const bookingExtraArbitrary = () =>
  fc.record({
    extra_type: bookingExtraTypeArbitrary(),
    quantity: fc.integer({ min: 1, max: 5 }),
    price: fc.integer({ min: 1000, max: 50000 }),
  });

/**
 * Generates a valid profile object
 */
export const profileArbitrary = () =>
  fc.record({
    id: uuidArbitrary(),
    email: emailArbitrary(),
    phone: phoneArbitrary(),
    full_name: fc.string({ minLength: 3, maxLength: 50 }),
    role: userRoleArbitrary(),
    loyalty_points: loyaltyPointsArbitrary(),
    loyalty_tier: loyaltyTierArbitrary(),
  });

/**
 * Generates a valid booking object
 */
export const bookingArbitrary = () =>
  fc
    .record({
      id: uuidArbitrary(),
      reference_number: bookingReferenceArbitrary(),
      customer_id: uuidArbitrary(),
      vehicle_id: uuidArbitrary(),
      start_date: futureDateArbitrary(),
      end_date: futureDateArbitrary(),
      base_price: priceArbitrary(),
      extras_price: fc.integer({ min: 0, max: 100000 }),
      seasonal_multiplier: seasonalMultiplierArbitrary(),
      loyalty_discount: fc.integer({ min: 0, max: 50000 }),
      total_amount: priceArbitrary(),
      status: bookingStatusArbitrary(),
      chauffeur_requested: fc.boolean(),
    })
    .filter((booking) => booking.end_date >= booking.start_date);
