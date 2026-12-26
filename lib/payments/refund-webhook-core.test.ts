import { describe, expect, it } from "vitest";
import {
  parseFlutterwaveRefundEvent,
  parsePaystackRefundEvent,
} from "./refund-webhook-core";

describe("parsePaystackRefundEvent", () => {
  const data = { id: 123, transaction_reference: "PAY_1", amount: 5000, failure_reason: "no funds" };

  it("maps processed/failed/pending", () => {
    expect(parsePaystackRefundEvent({ event: "refund.processed", data })?.outcome).toBe("processed");
    expect(parsePaystackRefundEvent({ event: "refund.failed", data })?.outcome).toBe("failed");
    expect(parsePaystackRefundEvent({ event: "refund.pending", data })?.outcome).toBe("pending");
  });

  it("extracts refs, amount and reason", () => {
    expect(parsePaystackRefundEvent({ event: "refund.failed", data })).toEqual({
      outcome: "failed",
      refundRefs: ["123"],
      paymentRef: "PAY_1",
      amountKobo: 5000,
      reason: "no funds",
    });
  });

  it("ignores non-refund events", () => {
    expect(parsePaystackRefundEvent({ event: "charge.success", data })).toBeNull();
  });
});

describe("parseFlutterwaveRefundEvent", () => {
  it("maps completed and converts major units to kobo", () => {
    const r = parseFlutterwaveRefundEvent({
      event: "refund.completed",
      data: { id: 9, tx_ref: "TX_1", amount_refunded: 50.5, status: "completed" },
    });
    expect(r).toMatchObject({ outcome: "processed", refundRefs: ["9"], paymentRef: "TX_1", amountKobo: 5050 });
  });

  it("maps failed by status", () => {
    expect(
      parseFlutterwaveRefundEvent({ event: "refund.updated", data: { id: 9, status: "failed" } })?.outcome,
    ).toBe("failed");
  });

  it("ignores non-refund events", () => {
    expect(parseFlutterwaveRefundEvent({ event: "charge.completed", data: {} })).toBeNull();
  });
});
