/**
 * Property-Based Testing Helpers
 *
 * This file contains helper functions for property-based tests.
 */

import * as fc from "fast-check";

/**
 * Runs a property test with default configuration
 *
 * @param property - The property to test
 * @param options - Optional fast-check configuration
 */
export const runPropertyTest = async (
  property: fc.IProperty<unknown>,
  options?: fc.Parameters<unknown>,
) => {
  await fc.assert(property, {
    numRuns: 100, // Run 100 test cases by default
    verbose: true,
    ...options,
  });
};

/**
 * Creates a property test with a custom name
 *
 * @param name - The name of the property
 * @param arbitraries - The arbitraries to use
 * @param predicate - The predicate to test
 */
export const property = <T extends unknown[]>(
  name: string,
  arbitraries: fc.Arbitrary<T[number]>[],
  predicate: (...args: T) => boolean | Promise<boolean>,
) => {
  return fc.property(...arbitraries, predicate);
};

/**
 * Calculates the percentage of a value
 *
 * @param value - The value to calculate percentage of
 * @param percentage - The percentage (e.g., 2 for 2%)
 */
export const calculatePercentage = (
  value: number,
  percentage: number,
): number => {
  return Math.round(value * (percentage / 100));
};

/**
 * Calculates the number of days between two dates
 *
 * @param startDate - The start date
 * @param endDate - The end date
 */
export const calculateDaysBetween = (
  startDate: Date,
  endDate: Date,
): number => {
  const msPerDay = 1000 * 60 * 60 * 24;
  const start = new Date(startDate).setHours(0, 0, 0, 0);
  const end = new Date(endDate).setHours(0, 0, 0, 0);
  return Math.round((end - start) / msPerDay);
};

/**
 * Checks if a date is in the past
 *
 * @param date - The date to check
 */
export const isPastDate = (date: Date): boolean => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const checkDate = new Date(date);
  checkDate.setHours(0, 0, 0, 0);
  return checkDate < today;
};

/**
 * Checks if two date ranges overlap
 *
 * @param range1Start - Start of first range
 * @param range1End - End of first range
 * @param range2Start - Start of second range
 * @param range2End - End of second range
 */
export const dateRangesOverlap = (
  range1Start: Date,
  range1End: Date,
  range2Start: Date,
  range2End: Date,
): boolean => {
  return range1Start <= range2End && range2Start <= range1End;
};

/**
 * Validates that a value is within a range
 *
 * @param value - The value to check
 * @param min - Minimum value (inclusive)
 * @param max - Maximum value (inclusive)
 */
export const isInRange = (value: number, min: number, max: number): boolean => {
  return value >= min && value <= max;
};

/**
 * Validates email format
 *
 * @param email - The email to validate
 */
export const isValidEmail = (email: string): boolean => {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
};

/**
 * Validates Nigerian phone number format
 *
 * @param phone - The phone number to validate
 */
export const isValidNigerianPhone = (phone: string): boolean => {
  const phoneRegex = /^(\+234|0)[789][01]\d{8}$/;
  return phoneRegex.test(phone);
};

/**
 * Calculates booking total with all components
 *
 * @param basePrice - Base vehicle price
 * @param extrasPrice - Total extras price
 * @param seasonalMultiplier - Seasonal pricing multiplier
 * @param loyaltyDiscount - Loyalty points discount
 */
export const calculateBookingTotal = (
  basePrice: number,
  extrasPrice: number,
  seasonalMultiplier: number,
  loyaltyDiscount: number,
): number => {
  const subtotal = (basePrice + extrasPrice) * seasonalMultiplier;
  return Math.max(0, subtotal - loyaltyDiscount);
};

/**
 * Checks if a booking reference has the correct format
 *
 * @param reference - The booking reference to validate
 */
export const isValidBookingReference = (reference: string): boolean => {
  const referenceRegex = /^HR-[A-Z0-9]{8}$/;
  return referenceRegex.test(reference);
};

/**
 * Checks if a UUID is valid (any version)
 *
 * @param uuid - The UUID to validate
 */
export const isValidUUID = (uuid: string): boolean => {
  const uuidRegex =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  return uuidRegex.test(uuid);
};
