/**
 * Seasonal Pricing Validation Schemas
 *
 * Zod schemas for validating seasonal pricing data.
 * Requirements: 17.8
 */

import { z } from "zod";

/**
 * Seasonal Pricing Schema
 * Validates seasonal pricing creation with date ranges and multipliers
 */
export const SeasonalPricingSchema = z
  .object({
    name: z
      .string()
      .min(1, "Name is required")
      .max(100, "Name must not exceed 100 characters"),
    startDate: z.date({
      message: "Start date is required",
    }),
    endDate: z.date({
      message: "End date is required",
    }),
    multiplier: z
      .number()
      .min(0, "Multiplier must be non-negative")
      .max(10, "Multiplier cannot exceed 10x"),
    isActive: z.boolean().optional().default(true),
  })
  .refine((data) => data.endDate >= data.startDate, {
    message: "End date must be on or after start date",
    path: ["endDate"],
  });

export type SeasonalPricingInput = z.infer<typeof SeasonalPricingSchema>;

/**
 * Seasonal Pricing Update Schema
 * For updating existing seasonal pricing rules
 */
export const SeasonalPricingUpdateSchema = z
  .object({
    name: z
      .string()
      .min(1, "Name is required")
      .max(100, "Name must not exceed 100 characters")
      .optional(),
    startDate: z
      .date({
        message: "Invalid start date",
      })
      .optional(),
    endDate: z
      .date({
        message: "Invalid end date",
      })
      .optional(),
    multiplier: z
      .number()
      .min(0, "Multiplier must be non-negative")
      .max(10, "Multiplier cannot exceed 10x")
      .optional(),
    isActive: z.boolean().optional(),
  })
  .refine(
    (data) => {
      // If both dates are provided, validate end >= start
      if (data.startDate && data.endDate) {
        return data.endDate >= data.startDate;
      }
      return true;
    },
    {
      message: "End date must be on or after start date",
      path: ["endDate"],
    },
  );

export type SeasonalPricingUpdateInput = z.infer<
  typeof SeasonalPricingUpdateSchema
>;
