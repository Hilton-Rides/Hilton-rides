/**
 * Vehicle Comparison Component
 * Displays side-by-side comparison of selected vehicles
 * Requirements: 59.1-59.7
 */

"use client";

import { vehiclePath } from "@/lib/utils/fleet-url";
import { useComparisonStore } from "@/lib/stores/comparison-store";
import Link from "next/link";
import { Scale, X } from "lucide-react";
import { VehicleImage as Image } from "@/components/fleet/vehicle-image";
import { StateView } from "@/components/ui/state-view";
import { BRAND_PLACEHOLDER_SRC } from "@/components/fleet/vehicle-card-image";
import { formatNaira } from "@/lib/format/locale";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { getVehicleImageUrl } from "@/lib/utils/vehicle-images";

const focusRing =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";
const goldButton = `inline-flex min-h-11 items-center justify-center rounded-md bg-accent-gold font-semibold text-accent-gold-foreground transition-colors duration-(--dur-fast) hover:bg-accent-gold/90 ${focusRing}`;
const outlineButton = `inline-flex min-h-11 items-center justify-center rounded-md border-2 border-accent-gold font-semibold text-accent-gold transition-colors duration-(--dur-fast) hover:bg-surface-muted ${focusRing}`;

export function VehicleComparison() {
  const { selectedVehicles, removeVehicle, clearAll } = useComparisonStore();
  const [vehicleImages, setVehicleImages] = useState<Record<string, string>>(
    {},
  );
  const supabase = createClient();

  useEffect(() => {
    async function fetchImages() {
      const images: Record<string, string> = {};

      for (const vehicle of selectedVehicles) {
        const { data } = await supabase
          .from("vehicle_images")
          .select("image_url")
          .eq("vehicle_id", vehicle.id)
          .eq("is_primary", true)
          .single();

        if (data && typeof data === "object" && "image_url" in data) {
          images[vehicle.id] = (data as any).image_url as string;
        } else {
          images[vehicle.id] = getVehicleImageUrl(vehicle);
        }
      }

      setVehicleImages(images);
    }

    if (selectedVehicles.length > 0) {
      fetchImages();
    }
  }, [selectedVehicles, supabase]);

  if (selectedVehicles.length === 0) {
    return (
      <div className="container mx-auto px-4 py-12">
        <StateView
          kind="empty"
          headingLevel="h1"
          title="No Vehicles Selected"
          description="Select up to 3 vehicles from the vehicle listing to compare them side-by-side."
          icon={<Scale className="size-6" />}
          action={
            <Link href="/vehicles" className={`${goldButton} px-6 py-3`}>
              Browse Vehicles
            </Link>
          }
        />
      </div>
    );
  }

  const rowLabel = "p-4 text-left font-medium text-text-muted";
  const row = "border-b border-border";
  const stripedRow = "border-b border-border bg-surface-muted";

  return (
    <div className="container mx-auto px-4 py-8 text-text-primary">
      {/* Header */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="mb-2 font-display text-3xl font-bold">
            Vehicle Comparison
          </h1>
          <p className="text-text-muted">
            Comparing {selectedVehicles.length} vehicle
            {selectedVehicles.length !== 1 ? "s" : ""}
          </p>
        </div>
        <button
          onClick={clearAll}
          className={`min-h-11 rounded-md border border-destructive/60 px-4 py-2 text-sm text-destructive transition-colors duration-(--dur-fast) hover:bg-destructive/10 ${focusRing}`}
        >
          Clear All
        </button>
      </div>

      {/* Comparison Table */}
      <div className="overflow-x-auto rounded-xl border border-border bg-surface-raised shadow-sm">
        <table className="w-full border-collapse">
          <caption className="sr-only">Selected vehicles compared side by side</caption>
          <thead>
            <tr className={row}>
              <th scope="col" className="bg-surface-muted p-4 text-left font-semibold">
                Feature
              </th>
              {selectedVehicles.map((vehicle) => (
                <th
                  key={vehicle.id}
                  scope="col"
                  className="relative bg-surface-muted p-4 text-center font-semibold"
                >
                  <button
                    onClick={() => removeVehicle(vehicle.id)}
                    className={`absolute right-1 top-1 inline-flex size-11 items-center justify-center rounded-md text-text-muted transition-colors duration-(--dur-fast) hover:text-destructive ${focusRing}`}
                    aria-label="Remove from comparison"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <div className="mt-6">
                    {vehicle.brand} {vehicle.model}
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {/* Images */}
            <tr className={row}>
              <th scope="row" className={rowLabel}>Image</th>
              {selectedVehicles.map((vehicle) => (
                <td key={vehicle.id} className="p-4">
                  <div className="relative aspect-video w-full overflow-hidden rounded-md bg-surface-muted">
                    <Image
                      src={vehicleImages[vehicle.id] || BRAND_PLACEHOLDER_SRC}
                      alt={`${vehicle.brand} ${vehicle.model}`}
                      fill
                      className="object-cover"
                      sizes="(max-width: 768px) 100vw, 33vw"
                    />
                  </div>
                </td>
              ))}
            </tr>

            {/* Year */}
            <tr className={stripedRow}>
              <th scope="row" className={rowLabel}>Year</th>
              {selectedVehicles.map((vehicle) => (
                <td key={vehicle.id} className="p-4 text-center">
                  {vehicle.year}
                </td>
              ))}
            </tr>

            {/* Type */}
            <tr className={row}>
              <th scope="row" className={rowLabel}>Type</th>
              {selectedVehicles.map((vehicle) => (
                <td key={vehicle.id} className="p-4 text-center capitalize">
                  {vehicle.type}
                </td>
              ))}
            </tr>

            {/* Passengers */}
            <tr className={stripedRow}>
              <th scope="row" className={rowLabel}>Passengers</th>
              {selectedVehicles.map((vehicle) => (
                <td key={vehicle.id} className="p-4 text-center">
                  {vehicle.passengers} seats
                </td>
              ))}
            </tr>

            {/* Transmission */}
            <tr className={row}>
              <th scope="row" className={rowLabel}>Transmission</th>
              {selectedVehicles.map((vehicle) => (
                <td key={vehicle.id} className="p-4 text-center capitalize">
                  {vehicle.transmission}
                </td>
              ))}
            </tr>

            {/* Price */}
            <tr className={stripedRow}>
              <th scope="row" className={rowLabel}>Price per Day</th>
              {selectedVehicles.map((vehicle) => (
                <td key={vehicle.id} className="p-4 text-center">
                  <span className="text-xl font-bold text-accent-gold">
                    {formatNaira(vehicle.price_per_day)}
                  </span>
                </td>
              ))}
            </tr>

            {/* Availability */}
            <tr className={row}>
              <th scope="row" className={rowLabel}>Availability</th>
              {selectedVehicles.map((vehicle) => (
                <td key={vehicle.id} className="p-4 text-center">
                  <span
                    className={`inline-block rounded-full border px-3 py-1 text-xs font-semibold ${
                      vehicle.is_available
                        ? "border-accent-blue/30 bg-accent-blue/10 text-accent-blue"
                        : "border-destructive/30 bg-destructive/10 text-destructive"
                    }`}
                  >
                    {vehicle.is_available ? "Available" : "Unavailable"}
                  </span>
                </td>
              ))}
            </tr>

            {/* Actions */}
            <tr>
              <th scope="row" className={rowLabel}>Actions</th>
              {selectedVehicles.map((vehicle) => (
                <td key={vehicle.id} className="p-4 text-center">
                  <div className="flex flex-col items-center gap-2">
                    <Link
                      href={vehiclePath(vehicle)}
                      className={`${outlineButton} px-4 py-2`}
                    >
                      View Details
                    </Link>
                    {vehicle.is_available && (
                      <Link
                        href={`/booking/${vehicle.id}`}
                        className={`${goldButton} px-4 py-2`}
                      >
                        Book Now
                      </Link>
                    )}
                  </div>
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}