/**
 * Input validation for confirming a Sample_Vehicle as fleet inventory.
 * Requirement 13.9
 *
 * Kept out of the "use server" action module so it can be imported by tests
 * and client code (a server-action file may only export async functions).
 */
import { z } from "zod";

/** Upper bound matches VehicleSchema.price_per_day and vehicles.price_per_day DECIMAL(10,2). */
export const MAX_DAILY_RATE = 999999.99;

/** True when `value` has at most two decimal places (naira and kobo). */
function hasAtMostTwoDecimals(value: number): boolean {
  const scaled = value * 100;
  return Math.abs(scaled - Math.round(scaled)) < 1e-6;
}

export const SampleConfirmationSchema = z.object({
  // z.guid(): any 8-4-4-4-12 hex id. Legacy seed ids are not RFC 4122 v1-8.
  vehicleId: z.guid("Invalid vehicle id"),
  dailyRate: z
    .number("Daily rate must be a number")
    .finite("Daily rate must be a number")
    .positive("Daily rate must be greater than 0")
    .max(MAX_DAILY_RATE, "Daily rate must not exceed 999,999.99")
    .refine(hasAtMostTwoDecimals, "Daily rate can have at most two decimal places"),
});

export type SampleConfirmationInput = z.infer<typeof SampleConfirmationSchema>;
