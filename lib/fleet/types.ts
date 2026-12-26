/** Fleet listing types (pure; no I/O). Requirements 13-17. */
import type { VehicleStatus } from "@/lib/availability/core";
import type { ResolvedImage } from "@/lib/images/types";

export type AvailabilityStatus = "available" | "booked" | "in_maintenance" | "unavailable";

export const FLEET_FILTERS = [
  "all",
  "luxury-sedans",
  "executive-sedans",
  "suvs",
  "luxury-suvs",
  "buses-vans",
  "electric",
  "chauffeur",
] as const;
export type FleetFilter = (typeof FLEET_FILTERS)[number];

export const FLEET_SORTS = ["recommended", "popular", "price-asc", "price-desc", "newest"] as const;
export type FleetSort = (typeof FLEET_SORTS)[number];

export interface FleetQuery {
  category: FleetFilter;
  sort: FleetSort;
  /** Search term; "" when absent or shorter than 2 characters. */
  q: string;
  /** ISO 8601. */
  pickupAt?: string;
  returnAt?: string;
}

/** A requested pickup/return window on the Fleet_Page; ISO 8601 UTC, return after pickup. */
export interface BookingWindow {
  pickupAt: string;
  returnAt: string;
}

export interface VehicleListItem {
  id: string;
  slug: string;
  brand: string;
  model: string;
  year: number;
  /** Phase 1 vehicle status; "inactive" vehicles are excluded from "all". */
  status: VehicleStatus;
  categoryName: string | null;
  categorySlug: string | null;
  /** Daily rate in Naira; null for a sample "rate on request". */
  pricePerDay: number | null;
  isSample: boolean;
  isFeatured: boolean;
  /** Popularity_Count: number of completed/blocking bookings. */
  popularityCount: number;
  /** ISO 8601. */
  createdAt: string;
  fuelType: string | null;
  transmission: string;
  passengers: number;
  luggageCapacity: number | null;
  airConditioning: boolean | null;
  chauffeurAvailable: boolean;
  description: string | null;
  mainImage: ResolvedImage | null;
  availability: AvailabilityStatus;
}
