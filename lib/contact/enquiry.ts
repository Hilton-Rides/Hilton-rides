/**
 * Contact enquiry prefill (premium-redesign Requirements 9.4, 14.6).
 *
 * Sample vehicles link to `/contact?vehicle={slug}` (or the vehicle id when
 * it has no slug yet). The page looks the vehicle up on the server and
 * prefills the enquiry from the looked-up record only; the raw parameter is
 * never echoed into the page.
 *
 * Pure and client-safe.
 */
import { isValidSlug } from "@/lib/utils/slugify";
import { isUuid } from "@/lib/utils/vehicle-route";

/** Longest slug accepted from the URL; real slugs are far shorter. */
export const MAX_VEHICLE_PARAM_LENGTH = 120;

export type EnquiryVehicleRef =
  | { kind: "slug"; value: string }
  | { kind: "id"; value: string };

/** The vehicle fields the enquiry text is built from. */
export interface EnquiryVehicle {
  brand: string;
  model: string;
  year: number;
}

export interface EnquiryPrefill {
  subject: string;
  message: string;
}

/**
 * Classifies the raw `vehicle` search param. Returns null for anything that
 * is not a well-formed slug or UUID, so no lookup is made for it.
 */
export function parseEnquiryVehicleParam(raw: unknown): EnquiryVehicleRef | null {
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (trimmed === "" || trimmed.length > MAX_VEHICLE_PARAM_LENGTH) return null;
  if (isUuid(trimmed)) return { kind: "id", value: trimmed.toLowerCase() };
  if (isValidSlug(trimmed)) return { kind: "slug", value: trimmed };
  return null;
}

/** "Mercedes-Benz S-Class 2023" from the vehicle record. */
export function enquiryVehicleName(v: EnquiryVehicle): string {
  const year = Number.isInteger(v.year) && v.year > 0 ? String(v.year) : "";
  return [v.brand.trim(), v.model.trim(), year].filter(Boolean).join(" ");
}

/** Subject and message that satisfy the contact form's minimum lengths. */
export function buildEnquiryPrefill(v: EnquiryVehicle): EnquiryPrefill {
  const name = enquiryVehicleName(v);
  return {
    subject: `Enquiry: ${name}`,
    message: `I would like to enquire about the ${name}. Please let me know the rate and availability.`,
  };
}
