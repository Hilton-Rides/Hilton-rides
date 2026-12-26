/**
 * Async Server Component that loads the secondary details-page data (duration
 * rates, related vehicles) for an already loaded vehicle and renders
 * `VehicleDetailsView`. Shared by `/fleet/{slug}` and the legacy
 * `/vehicles/{id}` fallback (Requirements 19.1, 19.5, 19.6, 19.12, 24.1).
 * Also reads the Self_Drive_Policy and computes the booking form's
 * Service_Modes (Requirements 19.7, 19.8).
 */
import "server-only";

import type { Metadata } from "next";
import type { VehicleDetail } from "@/lib/fleet/server/vehicle-detail";
import { getRelatedVehicles } from "@/lib/fleet/server/listing";
import { getVehicleDurationRates } from "@/lib/fleet/server/vehicle-pricing";
import { buildMonthCalendar } from "@/lib/fleet/detail";
import { allowedServiceModes } from "@/lib/booking/validation";
import { loadSelfDriveEnabled } from "@/lib/settings/server";
import type { VehicleListItem } from "@/lib/fleet/types";
import { generateBreadcrumbSchema } from "@/lib/utils/structured-data";
import { buildVehicleMetadata } from "@/lib/seo/metadata";
import { buildVehicleProductJsonLd } from "@/lib/seo/structured-data";
import { StructuredData } from "@/components/shared/structured-data";
import { getFavouriteState } from "@/lib/fleet/server/favourite-state";
import { VehicleDetailsView } from "./vehicle-details-view";
import { favouriteRenderer } from "./favourite-slot";

export async function VehicleDetailsPage({
  vehicle,
  path,
  now = new Date(),
}: {
  vehicle: VehicleDetail;
  /** Canonical path of this page, e.g. `/fleet/{slug}`. */
  path: string;
  now?: Date;
}) {
  const [durationRates, related, selfDriveEnabled, favourites] = await Promise.all([
    getVehicleDurationRates({
      vehicleId: vehicle.id,
      categoryId: vehicle.category?.id ?? null,
      isSample: vehicle.isSample,
      chauffeurAvailable: vehicle.chauffeurAvailable,
      pricePerDay: vehicle.pricePerDay,
    }),
    getRelatedVehicles(vehicle.id, vehicle.category?.id ?? null, 4, now).catch(
      (error): VehicleListItem[] => {
        console.error("Related vehicles unavailable:", error);
        return [];
      },
    ),
    loadSelfDriveEnabled(),
    // One favourites query for the header toggle and the related cards (18.1).
    getFavouriteState(),
  ]);
  const renderFavourite = favouriteRenderer(favourites);
  const calendar = buildMonthCalendar(vehicle.availabilityIntervals, now);
  // Requirements 19.7, 19.8: the booking form offers exactly these modes.
  const serviceModes = allowedServiceModes(vehicle, selfDriveEnabled);
  const name = `${vehicle.brand} ${vehicle.model}`;

  return (
    <>
      <StructuredData
        data={generateBreadcrumbSchema([
          { name: "Home", url: "/" },
          { name: "Fleet", url: "/vehicles" },
          { name, url: path },
        ])}
      />
      <StructuredData data={buildVehicleProductJsonLd(vehicle, path)} />
      <VehicleDetailsView
        vehicle={vehicle}
        durationRates={durationRates}
        calendar={calendar}
        related={related}
        serviceModes={serviceModes}
        favouriteSlot={renderFavourite(vehicle)}
        renderFavourite={renderFavourite}
      />
    </>
  );
}

/**
 * Title, description, canonical URL, Open Graph and Twitter tags for a details
 * page (Requirement 26.1). `path` is the canonical path: `/fleet/{slug}`, or
 * `/vehicles/{id}` for a vehicle without a slug.
 */
export function vehicleDetailMetadata(vehicle: VehicleDetail, path: string): Metadata {
  return buildVehicleMetadata(vehicle, path);
}
