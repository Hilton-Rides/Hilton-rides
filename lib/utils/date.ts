import { format, differenceInDays, addDays, isAfter, isBefore } from "date-fns";

/**
 * Format a date to a readable string
 */
export function formatDate(date: Date | string, formatStr = "PPP"): string {
  const dateObj = typeof date === "string" ? new Date(date) : date;
  return format(dateObj, formatStr);
}

/**
 * Calculate the number of days between two dates
 */
export function calculateDays(startDate: Date, endDate: Date): number {
  return differenceInDays(endDate, startDate) + 1; // Include both start and end dates
}

/**
 * Check if a date is in the past
 */
export function isPastDate(date: Date): boolean {
  return isBefore(date, new Date());
}

/**
 * Check if a date is in the future
 */
export function isFutureDate(date: Date): boolean {
  return isAfter(date, new Date());
}

/**
 * Generate an array of dates between start and end
 */
export function getDateRange(startDate: Date, endDate: Date): Date[] {
  const dates: Date[] = [];
  let currentDate = startDate;

  while (currentDate <= endDate) {
    dates.push(new Date(currentDate));
    currentDate = addDays(currentDate, 1);
  }

  return dates;
}
