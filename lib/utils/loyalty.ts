/**
 * Client-safe loyalty utilities
 * Pure functions that don't require database access
 */

import type { LoyaltyTier } from "@/types/database.types";

/**
 * Calculate loyalty tier based on total points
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
 * Get tier benefits and information
 */
export function getTierBenefits(tier: LoyaltyTier): {
  name: string;
  benefits: string[];
  discountRate: number;
  pointsRequired: number;
  nextTier?: string;
  pointsToNext?: number;
} {
  switch (tier) {
    case "bronze":
      return {
        name: "Bronze",
        benefits: [
          "Earn 2% points on every booking",
          "Access to standard vehicles",
          "Email support",
        ],
        discountRate: 0,
        pointsRequired: 0,
        nextTier: "Silver",
        pointsToNext: 2000,
      };
    case "silver":
      return {
        name: "Silver",
        benefits: [
          "Earn 2% points on every booking",
          "5% discount on all bookings",
          "Priority email support",
          "Access to premium vehicles",
        ],
        discountRate: 0.05,
        pointsRequired: 2000,
        nextTier: "Gold",
        pointsToNext: 5000,
      };
    case "gold":
      return {
        name: "Gold",
        benefits: [
          "Earn 2% points on every booking",
          "10% discount on all bookings",
          "24/7 priority support",
          "Access to luxury vehicles",
          "Free chauffeur service on select bookings",
        ],
        discountRate: 0.1,
        pointsRequired: 5000,
        nextTier: "Platinum",
        pointsToNext: 10000,
      };
    case "platinum":
      return {
        name: "Platinum",
        benefits: [
          "Earn 2% points on every booking",
          "15% discount on all bookings",
          "Dedicated account manager",
          "Access to exclusive vehicles",
          "Complimentary chauffeur service",
          "Airport meet & greet",
        ],
        discountRate: 0.15,
        pointsRequired: 10000,
      };
  }
}
