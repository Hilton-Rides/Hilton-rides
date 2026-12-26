/**
 * Builds the per-card favourite control from the page's one-time
 * `FavouriteState` (Requirement 18.1). Server-compatible: no "use client",
 * so server pages can pass the returned function to `renderFavourite`.
 */
import type { ReactNode } from "react";
import type { FavouriteState } from "@/lib/fleet/server/favourite-state";
import { FavouriteToggle } from "./favourite-toggle";

export interface FavouriteVehicle {
  id: string;
  brand: string;
  model: string;
}

export function favouriteRenderer(
  state: FavouriteState,
): (vehicle: FavouriteVehicle) => ReactNode {
  const saved = new Set(state.ids);
  return function renderFavourite(vehicle) {
    return (
      <FavouriteToggle
        vehicleId={vehicle.id}
        vehicleName={`${vehicle.brand} ${vehicle.model}`}
        initialFavourited={saved.has(vehicle.id)}
        signedIn={state.signedIn}
      />
    );
  };
}
