import { describe, expect, it } from "vitest";
import {
  LOCALE,
  TZ,
  formatDate,
  formatDateTime,
  formatDateTimeSeconds,
  formatDayMonth,
  formatDayMonthTime,
  formatLongDate,
  formatMonthYear,
  formatNaira,
  formatNumber,
} from "./locale";

describe("formatNaira", () => {
  it("formats whole amounts without decimals", () => {
    expect(formatNaira(50000)).toBe("₦50,000");
    expect(formatNaira(0)).toBe("₦0");
  });

  it("shows two decimals for fractional amounts", () => {
    expect(formatNaira(1234.5)).toBe("₦1,234.50");
  });

  it("handles negative amounts and -0", () => {
    expect(formatNaira(-500)).toBe("-₦500");
    expect(formatNaira(-0)).toBe("₦0");
  });

  it("returns an empty string for non-finite input", () => {
    expect(formatNaira(NaN)).toBe("");
    expect(formatNaira(Infinity)).toBe("");
  });

  it("uses the fixed business locale", () => {
    expect(LOCALE).toBe("en-NG");
    expect(TZ).toBe("Africa/Lagos");
  });
});

describe("formatDate", () => {
  it("formats an ISO date in Africa/Lagos", () => {
    expect(formatDate("2025-03-05T10:00:00Z")).toBe("5 Mar 2025");
  });

  it("applies the Lagos offset (UTC+1) across midnight", () => {
    // 23:30 UTC on 31 Dec is already 1 Jan in Lagos.
    expect(formatDate("2024-12-31T23:30:00Z")).toBe("1 Jan 2025");
    expect(formatDate("2024-12-31T22:59:00Z")).toBe("31 Dec 2024");
  });

  it("returns an empty string for invalid input", () => {
    expect(formatDate("")).toBe("");
    expect(formatDate("not a date")).toBe("");
  });
});

describe("formatNumber", () => {
  it("groups digits and rounds to a whole number", () => {
    expect(formatNumber(12345)).toBe("12,345");
    expect(formatNumber(1234567.6)).toBe("1,234,568");
    expect(formatNumber(0)).toBe("0");
  });

  it("never renders negative zero", () => {
    expect(formatNumber(-0)).toBe("0");
    expect(formatNumber(-0.4)).toBe("0");
    expect(formatNumber(-1500)).toBe("-1,500");
  });

  it("returns an empty string for non-finite input", () => {
    expect(formatNumber(NaN)).toBe("");
    expect(formatNumber(-Infinity)).toBe("");
  });
});

describe("formatDateTime", () => {
  it("formats date and 24-hour time in Africa/Lagos", () => {
    expect(formatDateTime("2025-03-05T09:05:00Z")).toBe("5 Mar 2025, 10:05");
    // 23:30 UTC on 31 Dec is 00:30 on 1 Jan in Lagos.
    expect(formatDateTime("2024-12-31T23:30:00Z")).toBe("1 Jan 2025, 00:30");
  });

  it("returns an empty string for invalid input", () => {
    expect(formatDateTime("")).toBe("");
    expect(formatDateTime("nope")).toBe("");
  });
});

describe("formatDayMonth", () => {
  it("formats day and short month in Africa/Lagos", () => {
    expect(formatDayMonth("2025-03-05T10:00:00Z")).toBe("5 Mar");
    // 23:30 UTC on 31 Dec is already 1 Jan in Lagos.
    expect(formatDayMonth("2024-12-31T23:30:00Z")).toBe("1 Jan");
  });

  it("returns an empty string for invalid input", () => {
    expect(formatDayMonth("")).toBe("");
    expect(formatDayMonth("nope")).toBe("");
  });
});

describe("formatDateTimeSeconds", () => {
  it("formats date and 24-hour time with seconds in Africa/Lagos", () => {
    expect(formatDateTimeSeconds("2025-03-05T09:05:30Z")).toBe("5 Mar 2025, 10:05:30");
    expect(formatDateTimeSeconds("2024-12-31T23:30:05Z")).toBe("1 Jan 2025, 00:30:05");
  });

  it("returns an empty string for invalid input", () => {
    expect(formatDateTimeSeconds("")).toBe("");
    expect(formatDateTimeSeconds("nope")).toBe("");
  });
});

describe("formatLongDate", () => {
  it("formats the full month name in Africa/Lagos", () => {
    expect(formatLongDate("2025-03-05T10:00:00Z")).toBe("5 March 2025");
    expect(formatLongDate("2024-12-31T23:30:00Z")).toBe("1 January 2025");
  });

  it("returns an empty string for invalid input", () => {
    expect(formatLongDate("")).toBe("");
    expect(formatLongDate("nope")).toBe("");
  });
});

describe("formatDayMonthTime", () => {
  it("formats day, short month and 24-hour time in Africa/Lagos", () => {
    expect(formatDayMonthTime("2025-03-05T09:05:00Z")).toBe("5 Mar, 10:05");
    expect(formatDayMonthTime("2024-12-31T23:30:00Z")).toBe("1 Jan, 00:30");
  });

  it("returns an empty string for invalid input", () => {
    expect(formatDayMonthTime("")).toBe("");
    expect(formatDayMonthTime("nope")).toBe("");
  });
});

describe("formatMonthYear", () => {
  it("formats the long month and year in Africa/Lagos", () => {
    expect(formatMonthYear("2025-03-15T12:00:00Z")).toBe("March 2025");
    expect(formatMonthYear("2024-12-31T23:30:00Z")).toBe("January 2025");
  });

  it("returns an empty string for invalid input", () => {
    expect(formatMonthYear("")).toBe("");
    expect(formatMonthYear("nope")).toBe("");
  });
});
