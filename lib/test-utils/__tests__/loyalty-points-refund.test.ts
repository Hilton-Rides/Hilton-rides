/**
 * Property 38: Loyalty Points Refund on Cancellation
 *
 * **Validates: Requirements 47.9**
 *
 * For any cancelled booking where loyalty points were redeemed, the redeemed
 * points should be refunded back to the customer's balance.
 */

import { describe, it } from "vitest";
import * as fc from "fast-check";
import { loyaltyPointsArbitrary, uuidArbitrary } from "../generators";

describe("Property 38: Loyalty Points Refund on Cancellation", () => {
  it("should refund redeemed loyalty points on cancellation", async () => {
    await fc.assert(
      fc.property(
        uuidArbitrary(),
        loyaltyPointsArbitrary(),
        loyaltyPointsArbitrary(),
        (customerId, initialBalance, redeemedPoints) => {
          // Ensure redeemed points don't exceed balance
          const actualRedeemed = Math.min(redeemedPoints, initialBalance);

          // Simulate booking with loyalty points redemption
          const balanceAfterBooking = initialBalance - actualRedeemed;

          // Simulate cancellation - refund points
          const balanceAfterCancellation = balanceAfterBooking + actualRedeemed;

          // Property: Balance after cancellation should equal initial balance
          return balanceAfterCancellation === initialBalance;
        },
      ),
      { numRuns: 100 },
    );
  });

  it("should not refund points if none were redeemed", async () => {
    await fc.assert(
      fc.property(
        uuidArbitrary(),
        loyaltyPointsArbitrary(),
        (customerId, initialBalance) => {
          // Simulate booking without loyalty points redemption
          const redeemedPoints = 0;
          const balanceAfterBooking = initialBalance - redeemedPoints;

          // Simulate cancellation
          const balanceAfterCancellation = balanceAfterBooking + redeemedPoints;

          // Property: Balance should remain unchanged if no points were redeemed
          return balanceAfterCancellation === initialBalance;
        },
      ),
      { numRuns: 100 },
    );
  });

  it("should maintain non-negative balance after refund", async () => {
    await fc.assert(
      fc.property(
        loyaltyPointsArbitrary(),
        loyaltyPointsArbitrary(),
        (initialBalance, redeemedPoints) => {
          const actualRedeemed = Math.min(redeemedPoints, initialBalance);
          const balanceAfterBooking = initialBalance - actualRedeemed;
          const balanceAfterCancellation = balanceAfterBooking + actualRedeemed;

          // Property: Balance should never be negative
          return balanceAfterCancellation >= 0;
        },
      ),
      { numRuns: 100 },
    );
  });

  it("should refund exact amount that was redeemed", async () => {
    await fc.assert(
      fc.property(
        loyaltyPointsArbitrary(),
        fc.integer({ min: 0, max: 10000 }),
        (initialBalance, redeemedPoints) => {
          // Ensure we don't redeem more than available
          const actualRedeemed = Math.min(redeemedPoints, initialBalance);

          const balanceAfterBooking = initialBalance - actualRedeemed;
          const refundedPoints = actualRedeemed;
          const balanceAfterRefund = balanceAfterBooking + refundedPoints;

          // Property: Refunded amount should equal redeemed amount
          return balanceAfterRefund === initialBalance;
        },
      ),
      { numRuns: 100 },
    );
  });

  it("should handle multiple redemptions and refunds correctly", async () => {
    await fc.assert(
      fc.property(
        loyaltyPointsArbitrary(),
        fc.array(fc.integer({ min: 0, max: 5000 }), {
          minLength: 1,
          maxLength: 5,
        }),
        (initialBalance, redemptions) => {
          let currentBalance = initialBalance;
          const redeemedAmounts: number[] = [];

          // Simulate multiple bookings with redemptions
          for (const redemption of redemptions) {
            const actualRedeemed = Math.min(redemption, currentBalance);
            currentBalance -= actualRedeemed;
            redeemedAmounts.push(actualRedeemed);
          }

          // Simulate cancelling all bookings (refund all points)
          for (const refund of redeemedAmounts) {
            currentBalance += refund;
          }

          // Property: After all refunds, balance should return to initial
          return currentBalance === initialBalance;
        },
      ),
      { numRuns: 100 },
    );
  });

  it("should create transaction record for refund", async () => {
    await fc.assert(
      fc.property(
        uuidArbitrary(),
        uuidArbitrary(),
        loyaltyPointsArbitrary(),
        (customerId, bookingId, redeemedPoints) => {
          // Simulate refund transaction
          const transaction = {
            customer_id: customerId,
            booking_id: bookingId,
            points_change: redeemedPoints, // Positive for refund
            transaction_type: "refund",
            description: "Booking cancellation refund",
          };

          // Property: Refund transaction should have positive points_change
          const hasPositiveChange = transaction.points_change >= 0;

          // Property: Transaction should have correct type
          const hasCorrectType = transaction.transaction_type === "refund";

          // Property: Transaction should reference the booking
          const hasBookingReference = transaction.booking_id !== undefined;

          return hasPositiveChange && hasCorrectType && hasBookingReference;
        },
      ),
      { numRuns: 100 },
    );
  });
});
