/**
 * Duration rates for the Vehicle_Details_Page pricing section (Requirement 19.5).
 * Reads the active base pricing rules and selects each unit's rate with the
 * Pricing_Engine's `selectBaseRate` (via `buildDurationRates`).
 */
import "server-only";

import { createServiceRoleClient } from "@/lib/supabase/service";
import { mapPricingRule } from "@/lib/pricing/server-inputs";
import { buildDurationRates, type DurationRate, type DurationRateContext } from "@/lib/fleet/detail";

export async function getVehicleDurationRates(ctx: DurationRateContext): Promise<DurationRate[]> {
  if (ctx.isSample) return [];
  try {
    // Service role: pricing_rules is readable only with pricing.manage; only
    // the selected public rates leave this function (same as the quote action).
    const service = createServiceRoleClient() as any;
    const { data, error } = await service
      .from("pricing_rules")
      .select("*")
      .eq("is_active", true)
      .eq("segment", "base")
      .in("unit", ["hour", "day", "week", "month"]);
    if (error) throw error;
    return buildDurationRates((data ?? []).map(mapPricingRule), ctx);
  } catch (error) {
    console.error("Error fetching pricing rules for vehicle details:", error);
    // Without rules, the daily rate still comes from the vehicle record.
    return buildDurationRates([], ctx);
  }
}
