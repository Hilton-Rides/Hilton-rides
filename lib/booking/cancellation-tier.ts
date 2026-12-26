/**
 * Cancellation policy tiers (Requirements 19.2, 47.4-47.6). Pure; no I/O.
 *
 *  - more than 7 days before start: 100% refund
 *  - 3 to 7 days before start:      50% refund
 *  - fewer than 3 days:             no refund
 */
export function daysUntilStart(
  startDate: Date | string,
  now: Date = new Date(),
): number {
  const start = startDate instanceof Date ? startDate : new Date(startDate);
  return Math.ceil((start.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
}

export function refundPercentageForDays(days: number): 0 | 50 | 100 {
  if (days > 7) return 100;
  if (days >= 3) return 50;
  return 0;
}

export function refundPercentageFor(
  startDate: Date | string,
  now: Date = new Date(),
): 0 | 50 | 100 {
  return refundPercentageForDays(daysUntilStart(startDate, now));
}

/** Refundable integer kobo for a total paid (kobo) at the given percentage. */
export function refundableKobo(totalKobo: number, percentage: number): number {
  if (!Number.isFinite(totalKobo) || totalKobo <= 0 || percentage <= 0) return 0;
  return Math.floor((totalKobo * Math.min(percentage, 100)) / 100);
}
