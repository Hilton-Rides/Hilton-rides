/**
 * Review Validation Schemas
 *
 * Zod schemas for validating review submissions.
 * Requirements: 32.4
 */

import { z } from "zod";

/**
 * Review Schema
 * Validates review submission with rating (1-5) and optional comment
 */
export const ReviewSchema = z.object({
  bookingId: z.string().uuid("Invalid booking ID"),
  rating: z
    .number()
    .int("Rating must be a whole number")
    .min(1, "Rating must be at least 1 star")
    .max(5, "Rating cannot exceed 5 stars"),
  comment: z
    .string()
    .max(1000, "Comment must not exceed 1000 characters")
    .optional()
    .or(z.literal("")),
});

export type ReviewInput = z.infer<typeof ReviewSchema>;

/**
 * Review Update Schema
 * For updating existing reviews
 */
export const ReviewUpdateSchema = z.object({
  rating: z
    .number()
    .int("Rating must be a whole number")
    .min(1, "Rating must be at least 1 star")
    .max(5, "Rating cannot exceed 5 stars")
    .optional(),
  comment: z
    .string()
    .max(1000, "Comment must not exceed 1000 characters")
    .optional()
    .or(z.literal("")),
});

export type ReviewUpdateInput = z.infer<typeof ReviewUpdateSchema>;
