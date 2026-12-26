import { describe, it, expect } from "vitest";
import { classifyPendingPayment, sortPaymentsForStaff } from "./reconcile-core";

const now = new Date("2025-01-10T12:00:00Z");
const ago = (ms: number) => new Date(now.getTime() - ms).toISOString();
const MIN = 60_000;
const HOUR = 60 * MIN;

describe("classifyPendingPayment", () => {
  it("skips payments younger than 10 minutes", () => {
    expect(classifyPendingPayment(ago(9 * MIN), now)).toBe("skip");
  });
  it("verifies payments from 10 minutes up to 48 hours", () => {
    expect(classifyPendingPayment(ago(10 * MIN), now)).toBe("verify");
    expect(classifyPendingPayment(ago(48 * HOUR - 1), now)).toBe("verify");
  });
  it("verifies then abandons at 48 hours or older", () => {
    expect(classifyPendingPayment(ago(48 * HOUR), now)).toBe("verify_then_abandon");
  });
  it("skips an unparseable date", () => {
    expect(classifyPendingPayment("nope", now)).toBe("skip");
  });
});

describe("sortPaymentsForStaff", () => {
  it("lists amount_mismatch first, then newest first", () => {
    const rows = [
      { id: "a", status: "success", created_at: "2025-01-03T00:00:00Z" },
      { id: "b", status: "amount_mismatch", created_at: "2025-01-01T00:00:00Z" },
      { id: "c", status: "failed", created_at: "2025-01-05T00:00:00Z" },
    ];
    expect(sortPaymentsForStaff(rows).map((r) => r.id)).toEqual(["b", "c", "a"]);
  });
});
