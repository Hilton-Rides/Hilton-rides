/**
 * Vehicle Validation Schemas
 *
 * Zod schemas for validating vehicle forms and inputs.
 * Requirements: 32.4, 32.5
 */

import { z } from "zod";

/**
 * Vehicle Schema
 * Validates all vehicle fields for create/update operations
 */
export const VehicleSchema = z.object({
  brand: z
    .string()
    .min(1, "Brand is required")
    .max(50, "Brand must not exceed 50 characters"),
  model: z
    .string()
    .min(1, "Model is required")
    .max(50, "Model must not exceed 50 characters"),
  year: z
    .number()
    .int("Year must be an integer")
    .min(2015, "Year must be 2015 or later")
    .max(2030, "Year must be 2030 or earlier"),
  type: z.enum(["sedan", "suv", "limousine", "luxury"], {
    message: "Invalid vehicle type",
  }),
  passengers: z
    .number()
    .int("Passengers must be an integer")
    .min(1, "Passengers must be at least 1")
    .max(12, "Passengers must not exceed 12"),
  transmission: z.enum(["automatic", "manual"], {
    message: "Invalid transmission type",
  }),
  price_per_day: z
    .number()
    .positive("Price per day must be greater than 0")
    .max(999999.99, "Price per day must not exceed 999,999.99"),
  description: z
    .string()
    .max(1000, "Description must not exceed 1000 characters")
    .optional()
    .nullable(),
  specifications: z
    .object({
      fuelType: z.string().optional(),
      engineSize: z.string().optional(),
      color: z.string().optional(),
      features: z.array(z.string()).optional(),
      safetyFeatures: z.array(z.string()).optional(),
      entertainment: z.array(z.string()).optional(),
    })
    .optional(),
  is_featured: z.boolean().optional(),
  is_available: z.boolean().optional(),
});

export type VehicleInput = z.infer<typeof VehicleSchema>;

/**
 * Vehicle Filter Schema
 * Validates filter parameters for vehicle listing queries
 */
export const VehicleFilterSchema = z.object({
  brand: z.string().optional(),
  type: z.enum(["sedan", "suv", "limousine", "luxury"]).optional(),
  transmission: z.enum(["automatic", "manual"]).optional(),
  minPrice: z.number().positive().optional(),
  maxPrice: z.number().positive().optional(),
  minPassengers: z.number().int().min(1).optional(),
  maxPassengers: z.number().int().max(12).optional(),
  isAvailable: z.boolean().optional(),
  isFeatured: z.boolean().optional(),
  searchQuery: z.string().max(100).optional(),
});

export type VehicleFilterInput = z.infer<typeof VehicleFilterSchema>;

/**
 * Vehicle Image Schema
 * Validates vehicle image upload data
 */
export const VehicleImageSchema = z.object({
  vehicle_id: z.string().uuid("Invalid vehicle ID"),
  image_url: z.string().url("Invalid image URL"),
  display_order: z.number().int().min(0).optional(),
  is_primary: z.boolean().optional(),
});

export type VehicleImageInput = z.infer<typeof VehicleImageSchema>;
