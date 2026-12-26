import { z } from "zod";

/**
 * Partner Validation Schemas
 * Requirements: 46.3, 46.7
 */

export const PartnerSchema = z.object({
  name: z
    .string()
    .min(1, "Partner name is required")
    .max(200, "Partner name must be less than 200 characters"),
  contact_email: z.string().email("Invalid email address"),
  contact_phone: z
    .string()
    .min(10, "Phone number must be at least 10 characters")
    .max(20, "Phone number must be less than 20 characters")
    .optional()
    .or(z.literal("")),
  commission_rate: z
    .number()
    .min(0, "Commission rate must be at least 0")
    .max(100, "Commission rate must be at most 100"),
  status: z.enum(["active", "inactive", "suspended"]).default("active"),
});

export type PartnerInput = z.infer<typeof PartnerSchema>;
