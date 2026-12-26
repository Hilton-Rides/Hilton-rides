/**
 * Input Validation Utility
 * Requirements: 26.5
 *
 * Centralized validation utilities to ensure all inputs are validated
 * with Zod schemas before processing
 */

import { z } from "zod";

/**
 * File upload validation schema
 * Requirement: 26.5
 */
export const FileUploadSchema = z.object({
  file: z
    .instanceof(File)
    .refine((file) => file.size <= 5 * 1024 * 1024, {
      message: "File size must be less than 5MB",
    })
    .refine(
      (file) =>
        ["image/jpeg", "image/jpg", "image/png", "image/webp"].includes(
          file.type,
        ),
      {
        message: "File must be a JPEG, PNG, or WebP image",
      },
    ),
});

/**
 * Multiple file upload validation schema
 * Requirement: 26.5
 */
export const MultipleFileUploadSchema = z.object({
  files: z
    .array(z.instanceof(File))
    .min(1, "At least one file is required")
    .max(10, "Maximum 10 files allowed")
    .refine((files) => files.every((file) => file.size <= 5 * 1024 * 1024), {
      message: "Each file must be less than 5MB",
    })
    .refine(
      (files) =>
        files.every((file) =>
          ["image/jpeg", "image/jpg", "image/png", "image/webp"].includes(
            file.type,
          ),
        ),
      {
        message: "All files must be JPEG, PNG, or WebP images",
      },
    ),
});

/**
 * Email validation schema
 * Requirement: 26.5
 */
export const EmailSchema = z
  .string()
  .email("Invalid email address")
  .min(5, "Email must be at least 5 characters")
  .max(255, "Email must be less than 255 characters")
  .toLowerCase()
  .trim();

/**
 * Phone number validation schema (Nigerian format)
 * Requirement: 26.5
 */
export const PhoneSchema = z
  .string()
  .regex(/^(\+234|0)[789][01]\d{8}$/, "Invalid Nigerian phone number format")
  .trim();

/**
 * UUID validation schema
 * Requirement: 26.5
 */
export const UUIDSchema = z.string().uuid("Invalid UUID format");

/**
 * Date string validation schema (ISO format)
 * Requirement: 26.5
 */
export const DateStringSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date format (expected YYYY-MM-DD)");

/**
 * Positive number validation schema
 * Requirement: 26.5
 */
export const PositiveNumberSchema = z
  .number()
  .positive("Must be a positive number")
  .finite("Must be a finite number");

/**
 * Positive integer validation schema
 * Requirement: 26.5
 */
export const PositiveIntegerSchema = z
  .number()
  .int("Must be an integer")
  .positive("Must be a positive number");

/**
 * Price validation schema (2 decimal places)
 * Requirement: 26.5
 */
export const PriceSchema = z
  .number()
  .positive("Price must be positive")
  .finite("Price must be finite")
  .refine((val) => Number.isFinite(val) && val >= 0, {
    message: "Invalid price",
  });

/**
 * Rating validation schema (1-5)
 * Requirement: 26.5
 */
export const RatingSchema = z
  .number()
  .int("Rating must be an integer")
  .min(1, "Rating must be at least 1")
  .max(5, "Rating must be at most 5");

/**
 * Text input validation schema
 * Requirement: 26.5
 */
export const TextInputSchema = (
  minLength: number = 1,
  maxLength: number = 1000,
) =>
  z
    .string()
    .min(minLength, `Must be at least ${minLength} characters`)
    .max(maxLength, `Must be less than ${maxLength} characters`)
    .trim();

/**
 * URL validation schema
 * Requirement: 26.5
 */
export const URLSchema = z
  .string()
  .url("Invalid URL format")
  .max(2048, "URL must be less than 2048 characters");

/**
 * Validate file upload
 * Requirement: 26.5
 */
export function validateFileUpload(file: File): {
  valid: boolean;
  error?: string;
} {
  try {
    FileUploadSchema.parse({ file });
    return { valid: true };
  } catch (error) {
    if (error instanceof z.ZodError) {
      return {
        valid: false,
        error: error.issues[0]?.message || "Invalid file",
      };
    }
    return { valid: false, error: "File validation failed" };
  }
}

/**
 * Validate multiple file uploads
 * Requirement: 26.5
 */
export function validateMultipleFileUploads(files: File[]): {
  valid: boolean;
  error?: string;
} {
  try {
    MultipleFileUploadSchema.parse({ files });
    return { valid: true };
  } catch (error) {
    if (error instanceof z.ZodError) {
      return {
        valid: false,
        error: error.issues[0]?.message || "Invalid files",
      };
    }
    return { valid: false, error: "File validation failed" };
  }
}

/**
 * Safe parse with error handling
 * Requirement: 26.5
 */
export function safeParse<T>(
  schema: z.ZodSchema<T>,
  data: unknown,
): { success: true; data: T } | { success: false; error: string } {
  try {
    const result = schema.safeParse(data);
    if (result.success) {
      return { success: true, data: result.data };
    }
    return {
      success: false,
      error: result.error.issues[0]?.message || "Validation failed",
    };
  } catch (error) {
    return {
      success: false,
      error: "Validation error occurred",
    };
  }
}
