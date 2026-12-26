/**
 * Booking Validation Schemas
 *
 * Zod schemas for validating booking forms and inputs across the 5-step wizard.
 * Requirements: 32.4, 32.5
 */

import { z } from "zod";

/**
 * Step 1: Date Selection Schema
 * Validates date range and chauffeur request
 */
export const DateSelectionSchema = z
  .object({
    startDate: z.date({
      message: "Start date is required",
    }),
    endDate: z.date({
      message: "End date is required",
    }),
    chauffeurRequested: z.boolean().default(false),
  })
  .refine((data) => data.endDate >= data.startDate, {
    message: "End date must be on or after start date",
    path: ["endDate"],
  })
  .refine(
    (data) => data.startDate >= new Date(new Date().setHours(0, 0, 0, 0)),
    {
      message: "Start date cannot be in the past",
      path: ["startDate"],
    },
  );

export type DateSelectionInput = z.infer<typeof DateSelectionSchema>;

/**
 * Booking Extra Schema
 * Validates individual extra items. Prices are never part of the client payload;
 * the server prices extras (Requirement 12.2).
 */
export const BookingExtraSchema = z.object({
  extraType: z.enum(
    ["child_seat", "insurance", "wifi", "gps", "phone_charger"],
    {
      message: "Invalid extra type",
    },
  ),
  quantity: z
    .number()
    .int()
    .min(1, "Quantity must be at least 1")
    .max(10, "Quantity cannot exceed 10"),
});

export type BookingExtraInput = z.infer<typeof BookingExtraSchema>;

/**
 * Step 2: Extras Selection Schema
 * Validates selected extras
 */
export const ExtrasSelectionSchema = z.object({
  extras: z.array(BookingExtraSchema).default([]),
});

export type ExtrasSelectionInput = z.infer<typeof ExtrasSelectionSchema>;

/**
 * Guest Information Schema
 * Validates guest details for Step 4
 */
export const GuestInfoSchema = z.object({
  roomNumber: z
    .string()
    .min(1, "Room number is required")
    .max(20, "Room number must not exceed 20 characters")
    .optional()
    .or(z.literal("")),
  flightNumber: z
    .string()
    .max(20, "Flight number must not exceed 20 characters")
    .optional()
    .or(z.literal("")),
  arrivalTime: z
    .string()
    .max(50, "Arrival time must not exceed 50 characters")
    .optional()
    .or(z.literal("")),
  specialRequests: z
    .string()
    .max(500, "Special requests must not exceed 500 characters")
    .optional()
    .or(z.literal("")),
});

export type GuestInfoInput = z.infer<typeof GuestInfoSchema>;

/**
 * Step 4: Guest Information Schema (wrapper)
 */
export const GuestInformationSchema = z.object({
  guestInfo: GuestInfoSchema,
});

export type GuestInformationInput = z.infer<typeof GuestInformationSchema>;

/**
 * Step 5: Payment Selection Schema
 * Validates payment provider selection
 */
export const PaymentSelectionSchema = z.object({
  paymentProvider: z.enum(["paystack", "flutterwave"], {
    message: "Please select a payment provider",
  }),
});

export type PaymentSelectionInput = z.infer<typeof PaymentSelectionSchema>;

/**
 * Complete Booking Schema
 * Validates the entire booking data before submission
 */
export const BookingSchema = z
  .object({
    vehicleId: z.string().uuid("Invalid vehicle ID"),
    startDate: z.date({
      message: "Start date is required",
    }),
    endDate: z.date({
      message: "End date is required",
    }),
    chauffeurRequested: z.boolean().default(false),
    extras: z.array(BookingExtraSchema).default([]),
    guestInfo: GuestInfoSchema,
    paymentProvider: z.enum(["paystack", "flutterwave"]),
  })
  .refine((data) => data.endDate >= data.startDate, {
    message: "End date must be on or after start date",
    path: ["endDate"],
  });

export type BookingInput = z.infer<typeof BookingSchema>;
