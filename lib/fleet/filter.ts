/** Fleet_Filter mapping (Requirements 16.2, 16.6). Pure. */
import { FLEET_FILTERS, type FleetFilter, type VehicleListItem } from "./types";

export type { FleetFilter } from "./types";

/** Vehicle_Category slugs per category-based filter. */
const CATEGORY_SLUGS: Partial<Record<FleetFilter, readonly string[]>> = {
  "luxury-sedans": ["luxury-sedan"],
  "executive-sedans": ["executive-sedan", "business-class"],
  suvs: ["premium-suv", "executive-suv"],
  "luxury-suvs": ["luxury-suv"],
  "buses-vans": ["premium-van", "bus"],
};

/** Display label per Fleet_Filter, for server-rendered text and the filter controls. */
export const FLEET_FILTER_LABELS: Readonly<Record<FleetFilter, string>> = {
  all: "All Vehicles",
  "luxury-sedans": "Luxury Sedans",
  "executive-sedans": "Executive Sedans",
  suvs: "SUVs",
  "luxury-suvs": "Luxury SUVs",
  "buses-vans": "Buses and Vans",
  electric: "Electric Vehicles",
  chauffeur: "Chauffeur Vehicles",
};

export function isFleetFilter(value: unknown): value is FleetFilter {
  return typeof value === "string" && (FLEET_FILTERS as readonly string[]).includes(value);
}

export function matchesFleetFilter(
  v: Pick<VehicleListItem, "status" | "categorySlug" | "fuelType" | "chauffeurAvailable">,
  filter: FleetFilter,
): boolean {
  switch (filter) {
    case "all":
      return v.status !== "inactive";
    case "electric":
      return (v.fuelType ?? "").trim().toLowerCase() === "electric";
    case "chauffeur":
      return v.chauffeurAvailable === true;
    default:
      return v.categorySlug != null && (CATEGORY_SLUGS[filter] ?? []).includes(v.categorySlug);
  }
}

/** Category slugs a filter selects, for building the SQL query; undefined for non-category filters. */
export function filterCategorySlugs(filter: FleetFilter): readonly string[] | undefined {
  return CATEGORY_SLUGS[filter];
}

/** Phase 1 `vehicles.type` to its equivalent filter; unknown types map to "all". */
export function legacyTypeToFilter(type: string): FleetFilter {
  switch (typeof type === "string" ? type.trim().toLowerCase() : "") {
    case "sedan":
      return "executive-sedans";
    case "luxury":
    case "limousine":
      return "luxury-sedans";
    case "suv":
      return "suvs";
    default:
      return "all";
  }
}
