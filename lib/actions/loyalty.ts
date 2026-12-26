"use server";

/**
 * Loyalty Server Actions
 * Requirements: 9.1-9.8
 */

import {
  awardPoints as awardPointsService,
  redeemPoints as redeemPointsService,
  getPointsBalance as getPointsBalanceService,
  getTransactionHistory as getTransactionHistoryService,
} from "@/lib/services/loyalty.service";
import type { LoyaltyTier, LoyaltyTransaction } from "@/types/database.types";

export type ActionResult<T = void> = {
  success: boolean;
  data?: T;
  error?: string;
};

/**
 * Award loyalty points to a customer
 */
export async function awardPoints(
  customerId: string,
  bookingAmount: number,
  bookingId: string,
): Promise<ActionResult> {
  try {
    await awardPointsService(customerId, bookingAmount, bookingId);
    return { success: true };
  } catch (error) {
    console.error("Error awarding points:", error);
    return { success: false, error: "Failed to award loyalty points" };
  }
}

/**
 * Redeem loyalty points
 */
export async function redeemPoints(
  customerId: string,
  pointsToRedeem: number,
  bookingId: string,
): Promise<ActionResult<{ discountAmount: number }>> {
  try {
    const result = await redeemPointsService(
      customerId,
      pointsToRedeem,
      bookingId,
    );

    if (!result.success) {
      return {
        success: false,
        error: result.error || "Failed to redeem points",
      };
    }

    // Points are redeemed 1:1 for currency discount
    const discountAmount = pointsToRedeem;
    return { success: true, data: { discountAmount } };
  } catch (error: any) {
    console.error("Error redeeming points:", error);
    return {
      success: false,
      error: error.message || "Failed to redeem points",
    };
  }
}

/**
 * Get customer's points balance
 */
export async function getPointsBalance(
  customerId: string,
): Promise<ActionResult<{ points: number; tier: LoyaltyTier }>> {
  try {
    const result = await getPointsBalanceService(customerId);

    if (!result.success) {
      return {
        success: false,
        error: result.error || "Failed to fetch points balance",
      };
    }

    return {
      success: true,
      data: { points: result.balance, tier: result.tier },
    };
  } catch (error) {
    console.error("Error fetching points balance:", error);
    return { success: false, error: "Failed to fetch points balance" };
  }
}

/**
 * Get transaction history
 */
export async function getTransactionHistory(
  customerId: string,
  limit: number = 10,
): Promise<ActionResult<{ transactions: LoyaltyTransaction[] }>> {
  try {
    const result = await getTransactionHistoryService(customerId, limit);

    if (!result.success) {
      return {
        success: false,
        error: result.error || "Failed to fetch transaction history",
      };
    }

    // Map the service result to match LoyaltyTransaction type
    const transactions = result.transactions.map((t: any) => ({
      id: t.id,
      customer_id: customerId,
      booking_id: null,
      points_change: t.points_change,
      transaction_type: t.transaction_type,
      description: t.description,
      created_at: t.created_at,
    })) as LoyaltyTransaction[];

    return { success: true, data: { transactions } };
  } catch (error) {
    console.error("Error fetching transaction history:", error);
    return { success: false, error: "Failed to fetch transaction history" };
  }
}
