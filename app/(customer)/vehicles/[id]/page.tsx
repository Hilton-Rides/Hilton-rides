/**
 * Legacy details route. Responds with a permanent redirect (308) to the
 * canonical /fleet/{slug} page (Requirement 5.10). A vehicle that has no slug
 * yet is served here by id, so card and hero links that fall back to
 * `/vehicles/{id}` still resolve.
 */
import { cache } from "react";
import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { getCurrentSlugForVehicleId } from "@/lib/service/vehicle-slug.service";
import { getVehicleDetailById } from "@/lib/fleet/server/vehicle-detail";
import {
  VehicleDetailsPage,
  vehicleDetailMetadata,
} from "@/components/fleet/vehicle-details-page";

type Props = {
  params: Promise<{ id: string }>;
};

const loadById = cache((id: string) => getVehicleDetailById(id));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const slug = await getCurrentSlugForVehicleId(id);
  if (slug.status === "found") return {};
  const result = await loadById(id);
  if (result.status !== "found") {
    return { title: "Vehicle Not Found", robots: { index: false } };
  }
  return vehicleDetailMetadata(result.vehicle, `/vehicles/${id}`);
}

export default async function VehicleDetailsByIdPage({ params }: Props) {
  const { id } = await params;
  const slug = await getCurrentSlugForVehicleId(id);
  if (slug.status === "found") {
    permanentRedirect(`/fleet/${encodeURIComponent(slug.slug)}`);
  }

  const result = await loadById(id);
  if (result.status !== "found") notFound();
  return <VehicleDetailsPage vehicle={result.vehicle} path={`/vehicles/${id}`} />;
}
