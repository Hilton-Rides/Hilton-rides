/**
 * Fleet_Page booking window helpers (premium-redesign task 14.6).
 *
 * **Validates: Requirements 16.4, 23.2**
 */
import { describe, expect, it } from "vitest";
import { clearWindowHref, parseFleetQuery, requestedWindow, windowSummaryText } from "./query";

const PICKUP = "2026-01-10T09:00:00.000Z";
const RETURN = "2026-01-12T17:30:00.000Z";

describe("requestedWindow", () => {
  it("returns both instants as ISO UTC when return is after pickup", () => {
    expect(requestedWindow({ pickupAt: PICKUP, returnAt: RETURN })).toEqual({
      pickupAt: PICKUP,
      returnAt: RETURN,
    });
    // Offsets are normalised to UTC.
    expect(
      requestedWindow({ pickupAt: "2026-01-10T10:00+01:00", returnAt: "2026-01-12T18:30+01:00" }),
    ).toEqual({ pickupAt: PICKUP, returnAt: RETURN });
  });

  it("returns null when either value is missing or not a date", () => {
    expect(requestedWindow({})).toBeNull();
    expect(requestedWindow({ pickupAt: PICKUP })).toBeNull();
    expect(requestedWindow({ returnAt: RETURN })).toBeNull();
    expect(requestedWindow({ pickupAt: "soon", returnAt: RETURN })).toBeNull();
    expect(requestedWindow({ pickupAt: PICKUP, returnAt: "later" })).toBeNull();
  });

  it("returns null when return is not after pickup", () => {
    expect(requestedWindow({ pickupAt: PICKUP, returnAt: PICKUP })).toBeNull();
    expect(requestedWindow({ pickupAt: RETURN, returnAt: PICKUP })).toBeNull();
  });

  it("reads the window parsed from the listing URL", () => {
    expect(requestedWindow(parseFleetQuery({ pickupAt: PICKUP, returnAt: RETURN }))).toEqual({
      pickupAt: PICKUP,
      returnAt: RETURN,
    });
    expect(requestedWindow(parseFleetQuery({ pickupAt: PICKUP, returnAt: "x" }))).toBeNull();
  });
});

describe("windowSummaryText", () => {
  it("shows both times in Africa/Lagos with the en-NG locale", () => {
    expect(windowSummaryText({ pickupAt: PICKUP, returnAt: RETURN })).toBe(
      "10 Jan 2026, 10:00 to 12 Jan 2026, 18:30",
    );
  });
});

describe("clearWindowHref", () => {
  it("drops pickupAt and returnAt but keeps category, sort and q", () => {
    const query = parseFleetQuery({
      category: "luxury-sedans",
      sort: "price-asc",
      q: "Benz",
      pickupAt: PICKUP,
      returnAt: RETURN,
    });
    const href = clearWindowHref(query);
    const url = new URL(href, "http://localhost");
    expect(url.pathname).toBe("/vehicles");
    expect(url.searchParams.get("category")).toBe("luxury-sedans");
    expect(url.searchParams.get("sort")).toBe("price-asc");
    expect(url.searchParams.get("q")).toBe("Benz");
    expect(url.searchParams.has("pickupAt")).toBe(false);
    expect(url.searchParams.has("returnAt")).toBe(false);
  });

  it("returns the bare listing path when nothing else is set", () => {
    expect(clearWindowHref(parseFleetQuery({ pickupAt: PICKUP, returnAt: RETURN }))).toBe(
      "/vehicles",
    );
  });
});
