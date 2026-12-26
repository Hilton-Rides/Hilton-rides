/**
 * Seasonal Pricing Server Actions
 *
 * Server-side actions for seasonal pricing CRUD operations.
 * Requirements: 17.2, 17.3, 17.4
 */

"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import {
  SeasonalPricingSchema,
  SeasonalPricingUpdateSchema,
  type SeasonalPricingInput,
  type SeasonalPricingUpdateInput,
} from "@/lib/validations/pricing.schema";
import type {
  SeasonalPricing,
  SeasonalPricingInsert,
  SeasonalPricingUpdate,
} from "@/types/database.types";

/**
 * Action result type for consistent error handling
 */
type ActionResult<T = void> = {
  success: boolean;
  error?: string;
  data?: T;
};

/**
 * Create Seasonal Pricing Action
 * Creates a new seasonal pricing rule
 * Requirements: 17.2, 17.3, 17.4
 */
export async function createSeasonalPricing(
  input: SeasonalPricingInput,
): Promise<ActionResult<SeasonalPricing>> {
  try {
    const supabase = await createClient();

    // Validate input
    const validated = SeasonalPricingSchema.parse(input);

    // Check for overlapping date ranges (Requirement 17.9)
    const { data: overlapping, error: overlapError } = await supabase
      .from("seasonal_pricing")
      .select("id, name, start_date, end_date")
      .eq("is_active", true)
      .or(
        `and(start_date.lte.${validated.endDate.toISOString().split("T")[0]},end_date.gte.${validated.startDate.toISOString().split("T")[0]})`,
      );

    if (overlapError) {
      return {
        success: false,
        error: `Failed to check for overlapping periods: ${overlapError.message}`,
      };
    }

    if (overlapping && overlapping.length > 0) {
      return {
        success: false,
        error: `Date range overlaps with existing pricing period: ${(overlapping[0] as any).name}`,
      };
    }

    // Create the seasonal pricing record
    const pricingData: SeasonalPricingInsert = {
      name: validated.name,
      start_date: validated.startDate.toISOString().split("T")[0],
      end_date: validated.endDate.toISOString().split("T")[0],
      multiplier: validated.multiplier,
      is_active: validated.isActive,
    };

    const { data, error } = await supabase
      .from("seasonal_pricing")
      // @ts-ignore - Supabase type inference issue
      .insert(pricingData)
      .select()
      .single<SeasonalPricing>();

    if (error) {
      return {
        success: false,
        error: `Failed to create seasonal pricing: ${error.message}`,
      };
    }

    // Revalidate admin pricing page
    revalidatePath("/admin/pricing");

    return {
      success: true,
      data,
    };
  } catch (error) {
    if (error instanceof Error) {
      return {
        success: false,
        error: error.message,
      };
    }
    return {
      success: false,
      error: "An unexpected error occurred",
    };
  }
}

/**
 * Update Seasonal Pricing Action
 * Updates an existing seasonal pricing rule
 * Requirements: 17.3, 17.7
 */
export async function updateSeasonalPricing(
  id: string,
  input: SeasonalPricingUpdateInput,
): Promise<ActionResult<SeasonalPricing>> {
  try {
    const supabase = await createClient();

    // Validate input
    const validated = SeasonalPricingUpdateSchema.parse(input);

    // Get the current pricing record
    const { data: current, error: fetchError } = await supabase
      .from("seasonal_pricing")
      .select("*")
      .eq("id", id)
      .single<SeasonalPricing>();

    if (fetchError || !current) {
      return {
        success: false,
        error: "Seasonal pricing not found",
      };
    }

    // Determine the final date range after update
    const finalStartDate = validated.startDate
      ? validated.startDate.toISOString().split("T")[0]
      : current.start_date;
    const finalEndDate = validated.endDate
      ? validated.endDate.toISOString().split("T")[0]
      : current.end_date;

    // Check for overlapping date ranges (excluding current record)
    const { data: overlapping, error: overlapError } = await supabase
      .from("seasonal_pricing")
      .select("id, name, start_date, end_date")
      .eq("is_active", true)
      .neq("id", id)
      .or(`and(start_date.lte.${finalEndDate},end_date.gte.${finalStartDate})`);

    if (overlapError) {
      return {
        success: false,
        error: `Failed to check for overlapping periods: ${overlapError.message}`,
      };
    }

    if (overlapping && overlapping.length > 0) {
      return {
        success: false,
        error: `Date range overlaps with existing pricing period: ${(overlapping[0] as any).name}`,
      };
    }

    // Build update object
    const updateData: SeasonalPricingUpdate = {};
    if (validated.name !== undefined) updateData.name = validated.name;
    if (validated.startDate !== undefined)
      updateData.start_date = validated.startDate.toISOString().split("T")[0];
    if (validated.endDate !== undefined)
      updateData.end_date = validated.endDate.toISOString().split("T")[0];
    if (validated.multiplier !== undefined)
      updateData.multiplier = validated.multiplier;
    if (validated.isActive !== undefined)
      updateData.is_active = validated.isActive;

    // Update the seasonal pricing record
    const { data, error } = await supabase
      .from("seasonal_pricing")
      // @ts-ignore - Supabase type inference issue
      .update(updateData)
      .eq("id", id)
      .select()
      .single<SeasonalPricing>();

    if (error) {
      return {
        success: false,
        error: `Failed to update seasonal pricing: ${error.message}`,
      };
    }

    // Revalidate admin pricing page
    revalidatePath("/admin/pricing");

    return {
      success: true,
      data,
    };
  } catch (error) {
    if (error instanceof Error) {
      return {
        success: false,
        error: error.message,
      };
    }
    return {
      success: false,
      error: "An unexpected error occurred",
    };
  }
}

/**
 * Delete Seasonal Pricing Action
 * Deletes a seasonal pricing rule
 * Requirements: 17.3
 */
export async function deleteSeasonalPricing(id: string): Promise<ActionResult> {
  try {
    const supabase = await createClient();

    const { error } = await supabase
      .from("seasonal_pricing")
      .delete()
      .eq("id", id);

    if (error) {
      return {
        success: false,
        error: `Failed to delete seasonal pricing: ${error.message}`,
      };
    }

    // Revalidate admin pricing page
    revalidatePath("/admin/pricing");

    return {
      success: true,
    };
  } catch (error) {
    if (error instanceof Error) {
      return {
        success: false,
        error: error.message,
      };
    }
    return {
      success: false,
      error: "An unexpected error occurred",
    };
  }
}

/**
 * Get Active Seasonal Pricing Action
 * Retrieves active seasonal pricing for a specific date range
 * Requirements: 17.4, 17.5
 */
export async function getActiveSeasonalPricing(
  startDate: Date,
  endDate: Date,
): Promise<ActionResult<SeasonalPricing | null>> {
  try {
    const supabase = await createClient();

    const startDateStr = startDate.toISOString().split("T")[0];
    const endDateStr = endDate.toISOString().split("T")[0];

    // Find active seasonal pricing that overlaps with the booking dates
    const { data, error } = await supabase
      .from("seasonal_pricing")
      .select("*")
      .eq("is_active", true)
      .lte("start_date", endDateStr)
      .gte("end_date", startDateStr)
      .order("multiplier", { ascending: false }) // Get highest multiplier if multiple overlap
      .limit(1)
      .maybeSingle();

    if (error) {
      return {
        success: false,
        error: `Failed to fetch seasonal pricing: ${error.message}`,
      };
    }

    return {
      success: true,
      data: data || null,
    };
  } catch (error) {
    if (error instanceof Error) {
      return {
        success: false,
        error: error.message,
      };
    }
    return {
      success: false,
      error: "An unexpected error occurred",
    };
  }
}

/**
 * Get All Seasonal Pricing Action
 * Retrieves all seasonal pricing rules for admin management
 * Requirements: 17.1
 */
export async function getAllSeasonalPricing(): Promise<
  ActionResult<SeasonalPricing[]>
> {
  try {
    const supabase = await createClient();

    const { data, error } = await supabase
      .from("seasonal_pricing")
      .select("*")
      .order("start_date", { ascending: false });

    if (error) {
      return {
        success: false,
        error: `Failed to fetch seasonal pricing: ${error.message}`,
      };
    }

    return {
      success: true,
      data: data || [],
    };
  } catch (error) {
    if (error instanceof Error) {
      return {
        success: false,
        error: error.message,
      };
    }
    return {
      success: false,
      error: "An unexpected error occurred",
    };
  }
}
