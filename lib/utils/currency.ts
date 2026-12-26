/**
 * Format a number as Nigerian Naira currency
 */
export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

/**
 * Calculate percentage of an amount
 */
export function calculatePercentage(
  amount: number,
  percentage: number,
): number {
  return (amount * percentage) / 100;
}

/**
 * Calculate loyalty points (2% of amount)
 */
export function calculateLoyaltyPoints(amount: number): number {
  return Math.floor(amount * 0.02);
}

/**
 * Format integer kobo (as returned by the server quote) as Naira.
 * Display only: the amount is never recalculated on the client.
 */
export function formatKobo(kobo: number): string {
  const naira = kobo / 100;
  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    minimumFractionDigits: Number.isInteger(naira) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(naira);
}
