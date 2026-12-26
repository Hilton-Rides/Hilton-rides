/**
 * Dashboard favourites list (Requirement 18.6).
 *
 * Server-compatible: no hooks, no browser APIs. The dashboard page loads the
 * signed-in user's favourite vehicles and passes them in. Each vehicle renders
 * with the shared VehicleCard and a saved FavouriteToggle; removing one
 * revalidates `/dashboard`, so the card leaves the list.
 */
import Link from "next/link";
import { Heart, TriangleAlert } from "lucide-react";
import { VehicleCard } from "@/components/fleet/vehicle-card";
import { favouriteRenderer } from "@/components/fleet/favourite-slot";
import { StateView } from "@/components/ui/state-view";
import type { VehicleListItem } from "@/lib/fleet/types";

export type FavouritesListResult =
  | { status: "ok"; vehicles: VehicleListItem[] }
  | { status: "error" };

const actionLinkClass =
  "btn-primary inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-6 py-3 text-sm font-semibold focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring";

export function FavouritesList({ result }: { result: FavouritesListResult }) {
  if (result.status === "error") {
    return (
      <StateView
        kind="error"
        title="We could not load your favourites"
        description="Please try again in a moment."
        icon={<TriangleAlert className="size-6" aria-hidden="true" />}
        action={
          <Link href="/dashboard?tab=favourites" className={actionLinkClass}>
            Try again
          </Link>
        }
      />
    );
  }

  if (result.vehicles.length === 0) {
    return (
      <StateView
        kind="empty"
        title="No favourites yet"
        description="Save vehicles you like from the fleet and they will appear here."
        icon={<Heart className="size-6" aria-hidden="true" />}
        action={
          <Link href="/vehicles" className={actionLinkClass}>
            Browse the fleet
          </Link>
        }
      />
    );
  }

  const renderFavourite = favouriteRenderer({
    signedIn: true,
    ids: result.vehicles.map((v) => v.id),
  });

  return (
    <section aria-labelledby="favourites-title" className="text-text-primary">
      <h2 id="favourites-title" className="mb-6 text-2xl">
        Your favourites
      </h2>
      <ul
        aria-label="Favourite vehicles"
        className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3"
      >
        {result.vehicles.map((vehicle) => (
          <li key={vehicle.id}>
            <VehicleCard
              vehicle={vehicle}
              headingLevel="h3"
              favouriteSlot={renderFavourite(vehicle)}
            />
          </li>
        ))}
      </ul>
    </section>
  );
}
