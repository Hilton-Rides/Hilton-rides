"use client";

/**
 * Loyalty Tab Component
 *
 * Wrapper for the LoyaltyDisplay component in the dashboard tabs.
 * Requirements: 7.6, 7.7, 7.8
 */

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { getTransactionHistory } from "@/lib/actions/loyalty";
import { getTierBenefits } from "@/lib/utils/loyalty";
import type { LoyaltyTier } from "@/types/database.types";
import { formatCurrency } from "@/lib/utils/currency";
import { formatLongDate } from "@/lib/format/locale";
import { Check, Lightbulb, Loader2 } from "lucide-react";
import { StateView } from "@/components/ui/state-view";

interface LoyaltyTabProps {
  userId: string;
}

export function LoyaltyTab({ userId }: LoyaltyTabProps) {
  const [loyaltyPoints, setLoyaltyPoints] = useState<number>(0);
  const [loyaltyTier, setLoyaltyTier] = useState<LoyaltyTier>("bronze");
  const [transactions, setTransactions] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchLoyaltyData = async () => {
      const supabase = createClient();

      // Fetch user's loyalty data
      const { data: profile } = await supabase
        .from("profiles")
        .select("loyalty_points, loyalty_tier")
        .eq("id", userId)
        .single();

      if (profile) {
        setLoyaltyPoints((profile as any).loyalty_points);
        setLoyaltyTier((profile as any).loyalty_tier);
      }

      // Fetch recent transactions
      const result = await getTransactionHistory(userId, 10);
      if (result.success && result.data) {
        setTransactions(result.data.transactions);
      }

      setIsLoading(false);
    };

    fetchLoyaltyData();
  }, [userId]);

  if (isLoading) {
    return (
      <StateView
        kind="loading"
        title="Loading your loyalty status"
        icon={<Loader2 className="size-6 animate-spin" />}
      />
    );
  }

  const tierInfo = getTierBenefits(loyaltyTier);

  // Calculate progress to next tier
  let progressPercentage = 0;
  let pointsToNext = 0;
  if (tierInfo.pointsToNext) {
    pointsToNext = tierInfo.pointsToNext - loyaltyPoints;
    const tierStart =
      loyaltyTier === "bronze"
        ? 0
        : loyaltyTier === "silver"
          ? 2000
          : loyaltyTier === "gold"
            ? 5000
            : 10000;
    progressPercentage =
      ((loyaltyPoints - tierStart) / (tierInfo.pointsToNext - tierStart)) * 100;
  }

  // Tier colors
  const tierColors: Record<LoyaltyTier, string> = {
    bronze: "text-accent-gold",
    silver: "text-text-muted",
    gold: "text-accent-gold",
    platinum: "text-accent-blue",
  };

  const tierBgColors: Record<LoyaltyTier, string> = {
    bronze: "bg-accent-gold/10 border-accent-gold/40",
    silver: "bg-surface-muted border-border",
    gold: "bg-accent-gold/10 border-accent-gold/50",
    platinum: "bg-accent-blue/10 border-accent-blue/40",
  };

  return (
    <div className="space-y-6">
      {/* Points Balance & Tier Status */}
      <div
        className={`rounded-lg border p-6 ${tierBgColors[loyaltyTier]} backdrop-blur-sm`}
      >
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm text-muted-foreground">Your Points</p>
            <p className="mt-1 text-4xl font-bold text-foreground">
              {loyaltyPoints.toLocaleString("en-NG")}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              ≈ {formatCurrency(loyaltyPoints)} in discounts
            </p>
          </div>
          <div className="text-right">
            <p className="text-sm text-muted-foreground">Current Tier</p>
            <p className={`mt-1 text-2xl font-bold ${tierColors[loyaltyTier]}`}>
              {tierInfo.name}
            </p>
          </div>
        </div>

        {/* Progress to Next Tier */}
        {tierInfo.nextTier && (
          <div className="mt-6">
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">
                Progress to {tierInfo.nextTier}
              </span>
              <span className="font-medium text-foreground">
                {pointsToNext > 0
                  ? `${pointsToNext.toLocaleString("en-NG")} points to go`
                  : "Tier unlocked!"}
              </span>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted">
              <div
                className="h-full bg-accent-gold transition-all duration-500"
                style={{ width: `${Math.min(progressPercentage, 100)}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Tier Benefits */}
      <div className="rounded-lg border border-border bg-card p-6">
        <h2 className="mb-4 text-lg font-semibold text-foreground">
          Your Benefits
        </h2>
        <ul className="space-y-2">
          {tierInfo.benefits.map((benefit, index) => (
            <li key={index} className="flex items-start gap-2 text-sm">
              <Check className="mt-0.5 h-4 w-4 shrink-0 text-accent-gold" aria-hidden="true" />
              <span className="text-muted-foreground">{benefit}</span>
            </li>
          ))}
        </ul>
      </div>

      {/* Recent Transactions */}
      <div className="rounded-lg border border-border bg-card p-6">
        <h2 className="mb-4 text-lg font-semibold text-foreground">
          Recent Activity
        </h2>
        {transactions.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No transactions yet. Start booking to earn points!
          </p>
        ) : (
          <div className="space-y-3">
            {transactions.map((transaction) => (
              <div
                key={transaction.id}
                className="flex items-center justify-between border-b border-border pb-3 last:border-0 last:pb-0"
              >
                <div className="flex-1">
                  <p className="text-sm font-medium text-foreground">
                    {transaction.description || "Transaction"}
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {formatLongDate(transaction.created_at)}
                  </p>
                </div>
                <div className="text-right">
                  <p
                    className={`text-sm font-semibold ${
                      transaction.points_change > 0
                        ? "text-accent-blue"
                        : "text-destructive"
                    }`}
                  >
                    {transaction.points_change > 0 ? "+" : ""}
                    {transaction.points_change.toLocaleString("en-NG")}
                  </p>
                  <p className="mt-0.5 text-xs capitalize text-muted-foreground">
                    {transaction.transaction_type}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* How to Earn More */}
      <div className="rounded-lg border border-accent-gold/50 bg-accent-gold/10 p-6">
        <h2 className="flex items-center gap-2 mb-2 text-lg font-semibold text-foreground">
          <Lightbulb className="h-5 w-5 text-accent-gold" aria-hidden="true" />
          How to Earn More Points
        </h2>
        <ul className="space-y-1 text-sm text-muted-foreground">
          <li>• Earn 2% points on every booking</li>
          <li>• Higher tiers unlock better benefits</li>
          <li>• Points never expire</li>
          <li>• Use points for instant discounts at checkout</li>
        </ul>
      </div>
    </div>
  );
}
