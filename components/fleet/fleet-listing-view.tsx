/**
 * Fleet_Page body (Requirements 16.9, 16.10, 25.2, 24.1).
 *
 * Server-compatible presentation for `/vehicles`: page heading, the slot for
 * the FleetControls island, the result count and either the card grid or the
 * empty/error State_View. Data is loaded by the page (`getFleetListing`) and
 * passed in, so this component has no hooks and no browser APIs.
 *
 * Grid: one column below 640px, two from 640px, three from 1024px, inside a
 * 1280px container (matches `VEHICLE_CARD_SIZES`).
 */
import type { ReactNode } from "react";
import Link from "next/link";
import { CarFront, SearchX, TriangleAlert } from "lucide-react";
import { FLEET_FILTER_LABELS } from "@/lib/fleet/filter";
import { clearWindowHref, requestedWindow, windowSummaryText } from "@/lib/fleet/query";
import type { FleetQuery, VehicleListItem } from "@/lib/fleet/types";
import { StateView } from "@/components/ui/state-view";
import { VehicleCard } from "./vehicle-card";

/**
 * Only the first card's image is preloaded. On a phone it is the only card in
 * view and the LCP element; preloading the rest of the desktop first row made
 * those images share the slow-4G link with it (Requirement 24.5). On wider
 * layouts the other first-row images are in view and load right after layout.
 */
const PRIORITY_CARD_COUNT = 1;

const actionLinkClass =
  "btn-primary inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-6 py-3 text-sm font-semibold focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring";

/** True when any filter, search or date differs from the unfiltered listing. */
export function hasActiveFilters(query: FleetQuery): boolean {
  return query.category !== "all" || query.q !== "" || !!query.pickupAt || !!query.returnAt;
}

/** "6 vehicles in Luxury Sedans matching “Benz”" (Requirement 16.9). */
export function resultCountText(count: number, query: FleetQuery): string {
  let text = `${count} ${count === 1 ? "vehicle" : "vehicles"}`;
  if (query.category !== "all") text += ` in ${FLEET_FILTER_LABELS[query.category]}`;
  if (query.q) text += ` matching \u201c${query.q}\u201d`;
  return text;
}

export type FleetListingResult =
  | { status: "ok"; vehicles: VehicleListItem[] }
  | { status: "error" };

export interface FleetListingViewProps {
  query: FleetQuery;
  result: FleetListingResult;
  /** FleetControls island (filter chips, sort, search; task 9.3). */
  controls?: ReactNode;
  /** Favourite control per vehicle (FavouriteToggle island; task 9.5). */
  renderFavourite?: (vehicle: VehicleListItem) => ReactNode;
}

export function FleetListingView({
  query,
  result,
  controls,
  renderFavourite,
}: FleetListingViewProps) {
  const bookingWindow = requestedWindow(query);
  return (
    <div className="bg-surface text-text-primary">
      <header className="border-b border-border px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
        <div className="mx-auto max-w-7xl">
          <p className="mb-3 text-sm font-semibold uppercase tracking-widest text-accent-gold">
            The Hilton-Rides fleet
          </p>
          <h1 className="mb-4 text-balance">Our fleet</h1>
          <p className="max-w-2xl text-lg text-text-muted">
            Premium sedans, SUVs and group vehicles for self-drive or chauffeured travel in Abuja.
          </p>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        {controls != null && (
          <div data-testid="fleet-controls-slot" className="mb-8">
            {controls}
          </div>
        )}

        {result.status === "error" ? (
          <StateView
            kind="error"
            title="We could not load the fleet"
            description="Please try again in a moment. If the problem continues, contact our team."
            icon={<TriangleAlert className="size-6" aria-hidden="true" />}
            action={
              <Link href="/vehicles" className={actionLinkClass}>
                Try again
              </Link>
            }
          />
        ) : (
          <>
            <div
              data-testid="fleet-result-summary"
              className="mb-6 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm font-medium text-text-muted"
            >
              <p data-testid="fleet-result-count" aria-live="polite">
                {resultCountText(result.vehicles.length, query)}
              </p>
              {bookingWindow && (
                <>
                  <p data-testid="fleet-window-summary">
                    <span className="sr-only">Pickup and return: </span>
                    {windowSummaryText(bookingWindow)}
                  </p>
                  <Link
                    href={clearWindowHref(query)}
                    className="inline-flex min-h-11 items-center text-accent-blue underline-offset-4 hover:underline focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  >
                    Clear dates
                  </Link>
                </>
              )}
            </div>

            {result.vehicles.length === 0 ? (
              <StateView
                kind="empty"
                title={
                  hasActiveFilters(query)
                    ? "No vehicles match your filters"
                    : "No vehicles are available yet"
                }
                description={
                  hasActiveFilters(query)
                    ? "Try a different category or search term, or clear all filters to see the full fleet."
                    : "No vehicles are listed right now. Please check back soon or contact our team."
                }
                icon={
                  hasActiveFilters(query) ? (
                    <SearchX className="size-6" aria-hidden="true" />
                  ) : (
                    <CarFront className="size-6" aria-hidden="true" />
                  )
                }
                action={
                  hasActiveFilters(query) ? (
                    <Link href="/vehicles" className={actionLinkClass}>
                      Clear all filters
                    </Link>
                  ) : (
                    <Link href="/contact" className={actionLinkClass}>
                      Contact us
                    </Link>
                  )
                }
              />
            ) : (
              <ul
                aria-label="Vehicles"
                className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3"
              >
                {result.vehicles.map((vehicle, index) => (
                  <li key={vehicle.id}>
                    <VehicleCard
                      vehicle={vehicle}
                      headingLevel="h2"
                      priority={index < PRIORITY_CARD_COUNT}
                      favouriteSlot={renderFavourite?.(vehicle)}
                      bookingWindow={bookingWindow}
                    />
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </div>
    </div>
  );
}
