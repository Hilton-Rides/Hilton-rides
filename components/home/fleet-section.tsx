/**
 * Homepage Fleet_Section (Requirements 14.9, 16.1, 25.2).
 *
 * Server-compatible: no hooks, no browser APIs. The page loads the fleet
 * (`getHomeFleet`) and passes the result in. The section offers every
 * Fleet_Filter as a link to the Fleet_Page pre-filtered by `category`, shows
 * up to six vehicles in Recommended order with the shared VehicleCard, and
 * links to the full fleet. Load failures and an empty fleet render a short
 * State_View instead of the grid.
 *
 * Grid: one column below 640px, two from 640px, three from 1024px (matches
 * `VEHICLE_CARD_SIZES`).
 */
import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowRight, Car, Warning } from "@phosphor-icons/react/dist/ssr";
import { VehicleCard } from "@/components/fleet/vehicle-card";
import { StateView } from "@/components/ui/state-view";
import { FLEET_FILTER_LABELS } from "@/lib/fleet/filter";
import { DEFAULT_SORT, serializeFleetQuery } from "@/lib/fleet/query";
import { FLEET_FILTERS, type FleetFilter, type VehicleListItem } from "@/lib/fleet/types";

/** Number of vehicles shown on the homepage. */
export const FLEET_SECTION_LIMIT = 6;

export type FleetSectionResult =
  | { status: "ok"; vehicles: VehicleListItem[] }
  | { status: "error" };

/** Fleet_Page URL pre-filtered by one Fleet_Filter ("All Vehicles" is the bare page). */
export function fleetFilterHref(filter: FleetFilter): string {
  const qs = serializeFleetQuery({ category: filter, sort: DEFAULT_SORT, q: "" }).toString();
  return qs ? `/vehicles?${qs}` : "/vehicles";
}

const focusRing =
  "focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring";

const chipClass = `inline-flex min-h-11 shrink-0 items-center rounded-full border border-border bg-surface-raised px-4 py-2 text-sm font-medium text-text-primary transition-colors duration-(--dur-fast) hover:border-accent-gold hover:bg-surface-muted ${focusRing}`;

const primaryLinkClass = `btn-primary inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-6 py-3 text-sm font-semibold ${focusRing}`;

export interface FleetSectionProps {
  result: FleetSectionResult;
  /** Favourite control per vehicle (FavouriteToggle island). */
  renderFavourite?: (vehicle: VehicleListItem) => ReactNode;
}

export function FleetSection({ result, renderFavourite }: FleetSectionProps) {
  const vehicles = result.status === "ok" ? result.vehicles.slice(0, FLEET_SECTION_LIMIT) : [];

  return (
    <section
      aria-labelledby="home-fleet-title"
      className="bg-surface px-4 py-16 text-text-primary sm:px-6 md:py-20 lg:px-8"
    >
      <div className="mx-auto max-w-7xl">
        <div className="mb-8 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="mb-3 text-sm font-semibold uppercase tracking-widest text-accent-gold">
              The Hilton-Rides fleet
            </p>
            <h2 id="home-fleet-title" className="mb-3 text-balance">
              Explore our fleet
            </h2>
            <p className="max-w-2xl text-lg text-text-muted">
              Luxury and executive sedans, SUVs, electric and group vehicles for self-drive or
              chauffeured travel in Abuja.
            </p>
          </div>
          <Link
            href="/vehicles"
            className={`inline-flex min-h-11 shrink-0 items-center gap-2 self-start rounded-lg font-semibold text-accent-gold underline-offset-4 hover:underline md:self-auto ${focusRing}`}
          >
            View full fleet
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        <nav aria-label="Browse the fleet by category" className="mb-10">
          <ul className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-2 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0">
            {FLEET_FILTERS.map((filter) => (
              <li key={filter} className="shrink-0">
                <Link href={fleetFilterHref(filter)} className={chipClass}>
                  {FLEET_FILTER_LABELS[filter]}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        {result.status === "error" ? (
          <StateView
            kind="error"
            headingLevel="h3"
            title="We could not load the fleet right now"
            description="Please try again in a moment, or browse the full fleet."
            icon={<Warning className="size-6" aria-hidden="true" />}
            action={
              <Link href="/vehicles" className={primaryLinkClass}>
                View full fleet
              </Link>
            }
          />
        ) : vehicles.length === 0 ? (
          <StateView
            kind="empty"
            headingLevel="h3"
            title="No vehicles are listed yet"
            description="Please check back soon or contact our team for a vehicle."
            icon={<Car className="size-6" aria-hidden="true" />}
            action={
              <Link href="/contact" className={primaryLinkClass}>
                Contact us
              </Link>
            }
          />
        ) : (
          <ul
            aria-label="Fleet vehicles"
            className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3"
          >
            {vehicles.map((vehicle) => (
              <li key={vehicle.id}>
                <VehicleCard
                  vehicle={vehicle}
                  headingLevel="h3"
                  favouriteSlot={renderFavourite?.(vehicle)}
                />
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
