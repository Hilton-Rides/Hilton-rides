import { z } from "zod";

/**
 * Maintenance Validation Schemas
 * Requirements: 48.3, 48.7
 */

export const MaintenanceSchema = z
  .object({
    vehicle_id: z.string().uuid("Invalid vehicle ID"),
    start_date: z.date({
      message: "Start date is required",
    }),
    end_date: z.date({
      message: "End date is required",
    }),
    maintenance_type: z
      .string()
      .min(1, "Maintenance type is required")
      .max(100, "Maintenance type must be less than 100 characters"),
    notes: z
      .string()
      .max(1000, "Notes must be less than 1000 characters")
      .optional(),
    status: z
      .enum(["scheduled", "in_progress", "completed", "cancelled"])
      .default("scheduled"),
  })
  .refine((data) => data.end_date >= data.start_date, {
    message: "End date must be on or after start date",
    path: ["end_date"],
  });

export type MaintenanceInput = z.infer<typeof MaintenanceSchema>;
