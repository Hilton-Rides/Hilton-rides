/**
 * Locale-fixed formatting (Req 23.2).
 *
 * Every helper passes an explicit locale and time zone to Intl, so output is
 * identical on the server and in the browser regardless of the process default
 * locale or TZ. Pure: no I/O, no reads of the current time.
 */

export const LOCALE = "en-NG";
export const TZ = "Africa/Lagos";

const wholeNairaFormat = new Intl.NumberFormat(LOCALE, {
  style: "currency",
  currency: "NGN",
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

const fractionalNairaFormat = new Intl.NumberFormat(LOCALE, {
  style: "currency",
  currency: "NGN",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const integerFormat = new Intl.NumberFormat(LOCALE, {
  maximumFractionDigits: 0,
});

const dateFormat = new Intl.DateTimeFormat(LOCALE, {
  timeZone: TZ,
  day: "numeric",
  month: "short",
  year: "numeric",
});

const longDateFormat = new Intl.DateTimeFormat(LOCALE, {
  timeZone: TZ,
  day: "numeric",
  month: "long",
  year: "numeric",
});

const dayMonthTimeFormat = new Intl.DateTimeFormat(LOCALE, {
  timeZone: TZ,
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

const dateTimeSecondsFormat = new Intl.DateTimeFormat(LOCALE, {
  timeZone: TZ,
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});

const dayMonthFormat = new Intl.DateTimeFormat(LOCALE, {
  timeZone: TZ,
  day: "numeric",
  month: "short",
});

const monthYearFormat = new Intl.DateTimeFormat(LOCALE, {
  timeZone: TZ,
  month: "long",
  year: "numeric",
});

const dateTimeFormat = new Intl.DateTimeFormat(LOCALE, {
  timeZone: TZ,
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/**
 * Format an amount in Naira (not kobo), e.g. 50000 -> "₦50,000" and
 * 1234.5 -> "₦1,234.50". Whole amounts show no decimals. Returns "" for
 * non-finite input.
 */
export function formatNaira(naira: number): string {
  if (!Number.isFinite(naira)) return "";
  // Normalise -0 so it never renders as "-₦0".
  const value = naira === 0 ? 0 : naira;
  const hasFraction = Math.round(value * 100) % 100 !== 0;
  return (hasFraction ? fractionalNairaFormat : wholeNairaFormat).format(value);
}

/**
 * Format a count or other plain number with digit grouping and no decimals,
 * e.g. 12345 -> "12,345" and 12.6 -> "13". Returns "" for non-finite input.
 */
export function formatNumber(value: number): string {
  if (!Number.isFinite(value)) return "";
  // Normalise -0 and values that round to zero so they never render as "-0".
  const rounded = Math.round(value);
  return integerFormat.format(rounded === 0 ? 0 : rounded);
}

/**
 * Format an ISO 8601 date/time string as a calendar date in Africa/Lagos,
 * e.g. "2025-03-05T10:00:00Z" -> "5 Mar 2025". Returns "" when the input
 * cannot be parsed.
 */
export function formatDate(iso: string): string {
  if (typeof iso !== "string" || iso === "") return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return dateFormat.format(date);
}

/**
 * Format an ISO 8601 date/time string as a date and 24-hour time in
 * Africa/Lagos, e.g. "2025-03-05T09:05:00Z" -> "5 Mar 2025, 10:05". Returns ""
 * when the input cannot be parsed.
 */
export function formatDateTime(iso: string): string {
  if (typeof iso !== "string" || iso === "") return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return dateTimeFormat.format(date);
}

/**
 * Format an ISO 8601 date/time string as a date and 24-hour time with seconds
 * in Africa/Lagos, e.g. "2025-03-05T09:05:30Z" -> "5 Mar 2025, 10:05:30".
 * Used for audit timestamps. Returns "" when the input cannot be parsed.
 */
export function formatDateTimeSeconds(iso: string): string {
  if (typeof iso !== "string" || iso === "") return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return dateTimeSecondsFormat.format(date);
}

/**
 * Format an ISO 8601 date/time string as a calendar date with the full month
 * name in Africa/Lagos, e.g. "2025-03-05T10:00:00Z" -> "5 March 2025".
 * Returns "" when the input cannot be parsed.
 */
export function formatLongDate(iso: string): string {
  if (typeof iso !== "string" || iso === "") return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return longDateFormat.format(date);
}

/**
 * Format an ISO 8601 date/time string as a day, short month and 24-hour time
 * in Africa/Lagos, e.g. "2025-03-05T09:05:00Z" -> "5 Mar, 10:05". Returns ""
 * when the input cannot be parsed.
 */
export function formatDayMonthTime(iso: string): string {
  if (typeof iso !== "string" || iso === "") return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return dayMonthTimeFormat.format(date);
}

/**
 * Format an ISO 8601 date/time string as a day and short month in
 * Africa/Lagos, e.g. "2025-03-05T10:00:00Z" -> "5 Mar". Used for compact
 * chart axis labels. Returns "" when the input cannot be parsed.
 */
export function formatDayMonth(iso: string): string {
  if (typeof iso !== "string" || iso === "") return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return dayMonthFormat.format(date);
}

/**
 * Format an ISO 8601 date/time string as a month and year in Africa/Lagos,
 * e.g. "2025-03-15T12:00:00Z" -> "March 2025". Returns "" when the input
 * cannot be parsed.
 */
export function formatMonthYear(iso: string): string {
  if (typeof iso !== "string" || iso === "") return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return monthYearFormat.format(date);
}
