/**
 * Authentication Validation Schemas
 *
 * Zod schemas for validating authentication forms and inputs.
 * Requirements: 32.4, 38.9
 */

import { z } from "zod";

/**
 * Sign Up Schema
 * Validates email, password, full name, and optional phone number
 */
export const SignUpSchema = z.object({
  email: z.string().min(1, "Email is required").email("Invalid email address"),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .regex(
      /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/,
      "Password must contain at least one uppercase letter, one lowercase letter, and one number",
    ),
  fullName: z
    .string()
    .min(2, "Full name must be at least 2 characters")
    .max(100, "Full name must not exceed 100 characters"),
  phone: z
    .string()
    .regex(/^\+?[1-9]\d{1,14}$/, "Invalid phone number format")
    .optional()
    .or(z.literal("")),
});

export type SignUpInput = z.infer<typeof SignUpSchema>;

/**
 * Sign In Schema
 * Validates email and password for login
 */
export const SignInSchema = z.object({
  email: z.string().min(1, "Email is required").email("Invalid email address"),
  password: z.string().min(1, "Password is required"),
});

export type SignInInput = z.infer<typeof SignInSchema>;

/**
 * OTP Schema
 * Validates phone number and OTP code for phone authentication
 */
export const OTPSchema = z.object({
  phone: z
    .string()
    .min(1, "Phone number is required")
    .regex(/^\+?[1-9]\d{1,14}$/, "Invalid phone number format"),
  otp: z
    .string()
    .length(6, "OTP must be 6 digits")
    .regex(/^\d{6}$/, "OTP must contain only numbers")
    .optional(),
});

export type OTPInput = z.infer<typeof OTPSchema>;

/**
 * Google OAuth Schema
 * No validation needed as Google handles authentication
 */
export const GoogleOAuthSchema = z.object({
  redirectTo: z.string().optional(),
});

export type GoogleOAuthInput = z.infer<typeof GoogleOAuthSchema>;
