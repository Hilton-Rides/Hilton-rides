import { describe, it, expect } from "vitest";
import * as fc from "fast-check";
import { buildStatusTimeline, holdCountdown, lagosInstant, toYmd } from "./ui";

describe("lagosInstant", () => {
  it("converts Lagos wall-clock time to UTC", () => {
    expect(lagosInstant("2030-01-15", "10:30")).toBe("2030-01-15T09:30:00.000Z");
  });
  it("rejects malformed input", () => {
    expect(lagosInstant("2030-1-5", "10:30")).toBeNull();
    expect(lagosInstant("2030-01-15", "25:00")).toBeNull();
  });
  it("toYmd uses the local calendar date", () => {
    expect(toYmd(new Date(2030, 0, 5))).toBe("2030-01-05");
  });
});

describe("holdCountdown", () => {
  const now = new Date("2030-01-01T10:00:00Z");
  it("formats time left as mm:ss", () => {
    expect(holdCountdown("2030-01-01T10:29:05Z", now).label).toBe("29:05");
  });
  it("is expired at or after the expiry and for missing expiry", () => {
    expect(holdCountdown("2030-01-01T10:00:00Z", now).expired).toBe(true);
    expect(holdCountdown(null, now).expired).toBe(true);
  });
  it("property: never negative, expired iff expiry <= now", () => {
    fc.assert(
      fc.property(fc.integer({ min: -100000, max: 100000 }), (offsetSec) => {
        const exp = new Date(now.getTime() + offsetSec * 1000).toISOString();
        const c = holdCountdown(exp, now);
        expect(c.minutes).toBeGreaterThanOrEqual(0);
        expect(c.seconds).toBeGreaterThanOrEqual(0);
        expect(c.expired).toBe(offsetSec <= 0);
      }),
      { numRuns: 100 },
    );
  });
});

describe("buildStatusTimeline", () => {
  it("orders history and lists remaining normal-path steps", () => {
    const view = buildStatusTimeline(
      [
        { from_status: "pending", to_status: "awaiting_payment", created_at: "2030-01-01T10:05:00Z" },
        { from_status: null, to_status: "pending", created_at: "2030-01-01T10:00:00Z" },
      ],
      "awaiting_payment",
    );
    expect(view.done.map((h) => h.to_status)).toEqual(["pending", "awaiting_payment"]);
    expect(view.upcoming).toEqual(["confirmed", "active", "completed"]);
  });
  it("has no upcoming steps for terminal or off-path statuses", () => {
    expect(buildStatusTimeline([], "cancelled").upcoming).toEqual([]);
    expect(buildStatusTimeline([], "refunded").upcoming).toEqual([]);
  });
});
