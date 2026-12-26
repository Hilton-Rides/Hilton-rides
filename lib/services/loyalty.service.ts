/**
 * Loyalty Service
 *
 * Handles loyalty points calculations, tier management, and point transactions.
 * Requirements: 9.1, 9.2, 9.3, 9.4
 */

import { createClient } from "@/lib/supabase/server";
import type {
  LoyaltyTier,
  LoyaltyTransactionInsert,
} from "@/types/database.types";

/**
 * Award loyalty points to a customer
 * Points are calculated as 2% of the booking amount
 * Requirements: 9.1, 9.2
 */
export async function awardPoints(
  customerId: string,
  bookingAmount: number,
  bookingId: string,
): Promise<{ success: boolean; pointsAwarded: number; error?: string }> {
  try {
    const supabase = await createClient();

    // Calculate points (2% of booking amount)
    const pointsAwarded = Math.floor(bookingAmount * 0.02);

    // Get current points balance
    const { data: profile, error: profileError } = await (supabase as any)
      .from("profiles")
      .select("loyalty_points")
      .eq("id", customerId)
      .single();

    if (profileError || !profile) {
      return {
        success: false,
        pointsAwarded: 0,
        error: "Failed to fetch customer profile",
      };
    }

    const newBalance = profile.loyalty_points + pointsAwarded;

    // Update profile with new points balance
    const { error: updateError } = await (supabase as any)
      .from("profiles")
      .update({ loyalty_points: newBalance })
      .eq("id", customerId);

    if (updateError) {
      return {
        success: false,
        pointsAwarded: 0,
        error: "Failed to update loyalty points",
      };
    }

    // Create loyalty transaction record
    const transaction: LoyaltyTransactionInsert = {
      customer_id: customerId,
      booking_id: bookingId,
      points_change: pointsAwarded,
      transaction_type: "earned",
      description: `Earned ${pointsAwarded} points from booking`,
    };

    const { error: transactionError } = await (supabase as any)
      .from("loyalty_transactions")
      .insert(transaction);

    if (transactionError) {
      console.error("Failed to create loyalty transaction:", transactionError);
      // Don't fail the operation if transaction logging fails
    }

    return {
      success: true,
      pointsAwarded,
    };
  } catch (error) {
    console.error("Error awarding loyalty points:", error);
    return {
      success: false,
      pointsAwarded: 0,
      error: "An unexpected error occurred",
    };
  }
}

/**
 * Redeem loyalty points for a discount
 * Validates that customer has sufficient balance
 * Requirements: 9.3
 */
export async function redeemPoints(
  customerId: string,
  pointsToRedeem: number,
  bookingId: string,
): Promise<{ success: boolean; newBalance: number; error?: string }> {
  try {
    const supabase = await createClient();

    // Validate points to redeem is positive
    if (pointsToRedeem <= 0) {
      return {
        success: false,
        newBalance: 0,
        error: "Points to redeem must be positive",
      };
    }

    // Get current points balance
    const { data: profile, error: profileError } = await (supabase as any)
      .from("profiles")
      .select("loyalty_points")
      .eq("id", customerId)
      .single();

    if (profileError || !profile) {
      return {
        success: false,
        newBalance: 0,
        error: "Failed to fetch customer profile",
      };
    }

    // Check if customer has sufficient balance
    if (profile.loyalty_points < pointsToRedeem) {
      return {
        success: false,
        newBalance: profile.loyalty_points,
        error: "Insufficient loyalty points balance",
      };
    }

    const newBalance = profile.loyalty_points - pointsToRedeem;

    // Update profile with new points balance
    const { error: updateError } = await (supabase as any)
      .from("profiles")
      .update({ loyalty_points: newBalance })
      .eq("id", customerId);

    if (updateError) {
      return {
        success: false,
        newBalance: profile.loyalty_points,
        error: "Failed to update loyalty points",
      };
    }

    // Create loyalty transaction record
    const transaction: LoyaltyTransactionInsert = {
      customer_id: customerId,
      booking_id: bookingId,
      points_change: -pointsToRedeem,
      transaction_type: "redeemed",
      description: `Redeemed ${pointsToRedeem} points for discount`,
    };

    const { error: transactionError } = await (supabase as any)
      .from("loyalty_transactions")
      .insert(transaction);

    if (transactionError) {
      console.error("Failed to create loyalty transaction:", transactionError);
      // Don't fail the operation if transaction logging fails
    }

    return {
      success: true,
      newBalance,
    };
  } catch (error) {
    console.error("Error redeeming loyalty points:", error);
    return {
      success: false,
      newBalance: 0,
      error: "An unexpected error occurred",
    };
  }
}

/**
 * Calculate loyalty tier based on total points accumulated
 * Requirements: 9.4
 *
 * Tier thresholds:
 * - Bronze: 0-1999 points
 * - Silver: 2000-4999 points
 * - Gold: 5000-9999 points
 * - Platinum: 10000+ points
 */
export function calculateTier(totalPoints: number): LoyaltyTier {
  if (totalPoints >= 10000) {
    return "platinum";
  } else if (totalPoints >= 5000) {
    return "gold";
  } else if (totalPoints >= 2000) {
    return "silver";
  } else {
    return "bronze";
  }
}

/**
 * Get tier benefits description
 * Requirements: 9.4
 */
export function getTierBenefits(tier: LoyaltyTier): {
  name: string;
  benefits: string[];
  nextTier?: string;
  pointsToNext?: number;
} {
  switch (tier) {
    case "bronze":
      return {
        name: "Bronze",
        benefits: [
          "Earn 2% points on all bookings",
          "Redeem points for discounts",
          "Priority customer support",
        ],
        nextTier: "Silver",
        pointsToNext: 2000,
      };
    case "silver":
      return {
        name: "Silver",
        benefits: [
          "All Bronze benefits",
          "5% discount on weekend bookings",
          "Free vehicle upgrade (subject to availability)",
          "Extended cancellation window",
        ],
        nextTier: "Gold",
        pointsToNext: 5000,
      };
    case "gold":
      return {
        name: "Gold",
        benefits: [
          "All Silver benefits",
          "10% discount on all bookings",
          "Complimentary chauffeur service (1 day per booking)",
          "Priority vehicle selection",
          "Free airport pickup",
        ],
        nextTier: "Platinum",
        pointsToNext: 10000,
      };
    case "platinum":
      return {
        name: "Platinum",
        benefits: [
          "All Gold benefits",
          "15% discount on all bookings",
          "Complimentary chauffeur service (entire booking)",
          "Exclusive access to premium vehicles",
          "Dedicated account manager",
          "Flexible cancellation policy",
        ],
      };
    default:
      return {
        name: "Bronze",
        benefits: ["Earn 2% points on all bookings"],
        nextTier: "Silver",
        pointsToNext: 2000,
      };
  }
}

/**
 * Get customer's current loyalty points balance
 * Requirements: 9.2
 */
export async function getPointsBalance(customerId: string): Promise<{
  success: boolean;
  balance: number;
  tier: LoyaltyTier;
  error?: string;
}> {
  try {
    const supabase = await createClient();

    const { data: profile, error: profileError } = await (supabase as any)
      .from("profiles")
      .select("loyalty_points, loyalty_tier")
      .eq("id", customerId)
      .single();

    if (profileError || !profile) {
      return {
        success: false,
        balance: 0,
        tier: "bronze",
        error: "Failed to fetch loyalty balance",
      };
    }

    return {
      success: true,
      balance: profile.loyalty_points,
      tier: profile.loyalty_tier as LoyaltyTier,
    };
  } catch (error) {
    console.error("Error fetching loyalty balance:", error);
    return {
      success: false,
      balance: 0,
      tier: "bronze",
      error: "An unexpected error occurred",
    };
  }
}

/**
 * Get customer's loyalty transaction history
 * Requirements: 9.6
 */
export async function getTransactionHistory(
  customerId: string,
  limit: number = 10,
): Promise<{
  success: boolean;
  transactions: Array<{
    id: string;
    points_change: number;
    transaction_type: string;
    description: string | null;
    created_at: string;
  }>;
  error?: string;
}> {
  try {
    const supabase = await createClient();

    const { data: transactions, error: transactionsError } = await supabase
      .from("loyalty_transactions")
      .select("id, points_change, transaction_type, description, created_at")
      .eq("customer_id", customerId)
      .order("created_at", { ascending: false })
      .limit(limit);

    if (transactionsError) {
      return {
        success: false,
        transactions: [],
        error: "Failed to fetch transaction history",
      };
    }

    return {
      success: true,
      transactions: transactions || [],
    };
  } catch (error) {
    console.error("Error fetching transaction history:", error);
    return {
      success: false,
      transactions: [],
      error: "An unexpected error occurred",
    };
  }
}
