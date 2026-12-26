/**
 * Fleet_Page (`/vehicles`). Server Component (Requirements 16.5, 16.9, 16.10, 24.1).
 *
 * Reads the URL query (`category`, legacy `type`, `sort`, `q`, `pickupAt`,
 * `returnAt`) through `parseFleetQuery`, which coerces unknown values to the
 * defaults, and renders the matching result on the server from
 * `getFleetListing`. The FleetControls island updates the URL and this page
 * re-renders from the new query.
 */
import type { Metadata } from "next";
import { parseFleetQuery } from "@/lib/fleet/query";
import { staticPageMetadata } from "@/lib/seo/metadata";
import { getFleetListing } from "@/lib/fleet/server/listing";
import { getFavouriteState } from "@/lib/fleet/server/favourite-state";
import type { FleetQuery } from "@/lib/fleet/types";
import {
  FleetListingView,
  type FleetListingResult,
} from "@/components/fleet/fleet-listing-view";
import { FleetControls } from "@/components/fleet/fleet-controls";
import { favouriteRenderer } from "@/components/fleet/favourite-slot";

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

// Filtered/sorted URLs share the canonical `/vehicles` (Requirement 26.1).
export const metadata: Metadata = staticPageMetadata("fleet");

async function loadListing(query: FleetQuery): Promise<FleetListingResult> {
  try {
    return { status: "ok", vehicles: await getFleetListing(query) };
  } catch (error) {
    console.error("Fleet listing unavailable:", error);
    return { status: "error" };
  }
}

export default async function VehiclesPage({ searchParams }: Props) {
  const query = parseFleetQuery(await searchParams);
  // Favourites load once for the page, not per card (Requirement 18.1).
  const [result, favourites] = await Promise.all([loadListing(query), getFavouriteState()]);

  return (
    <FleetListingView
      query={query}
      result={result}
      controls={<FleetControls query={query} />}
      renderFavourite={favouriteRenderer(favourites)}
    />
  );
}
