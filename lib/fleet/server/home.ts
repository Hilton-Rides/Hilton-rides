/**
 * Homepage fleet loader (Requirements 9.1, 9.5, 16.1, 24.1). Reads the
 * non-inactive fleet once through `getFleetListing` (resolved main images,
 * Recommended order) and derives both homepage consumers from it: up to six
 * featured hero slides with a valid image, and the Fleet_Section listing.
 */
import "server-only";
import { unstable_rethrow } from "next/navigation";
import { buildHeroSlides, type HeroSlide } from "@/lib/fleet/hero";
import { DEFAULT_CATEGORY, DEFAULT_SORT } from "@/lib/fleet/query";
import { getFleetListing } from "@/lib/fleet/server/listing";
import type { VehicleListItem } from "@/lib/fleet/types";

export type HomeFleetListing =
  | { status: "ok"; vehicles: VehicleListItem[] }
  | { status: "error" };

export interface HomeFleet {
  /** [] when no vehicle qualifies or loading failed; the page then shows the brand hero. */
  slides: HeroSlide[];
  /** Recommended-order listing for the Fleet_Section. */
  fleet: HomeFleetListing;
}

export async function getHomeFleet(now: Date = new Date()): Promise<HomeFleet> {
  try {
    const vehicles = await getFleetListing(
      { category: DEFAULT_CATEGORY, sort: DEFAULT_SORT, q: "" },
      now,
    );
    return { slides: buildHeroSlides(vehicles), fleet: { status: "ok", vehicles } };
  } catch (error) {
    // Let Next's dynamic-rendering signal (cookies() during prerender) propagate.
    unstable_rethrow(error);
    console.error("Failed to load the homepage fleet:", error);
    return { slides: [], fleet: { status: "error" } };
  }
}
