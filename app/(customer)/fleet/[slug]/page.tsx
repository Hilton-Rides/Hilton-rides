/**
 * Canonical vehicle details route: /fleet/{slug} (Requirements 5.9-5.14,
 * 19.1-19.6, 19.12, 19.13, 24.1). Server Component: the vehicle, Gallery_Set,
 * category, specifications, features and availability are loaded on the
 * server by `getVehicleDetail`.
 *
 * - current slug, active vehicle: renders details
 * - historical slug: permanent redirect (308) to the current slug
 * - unknown slug: 404
 * - inactive vehicle: 410, returned by middleware before this page renders
 *   (see middleware.ts). Staff can read inactive vehicles through RLS and so
 *   pass the middleware check; for them the page 404s.
 */
import { cache } from "react";
import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { getVehicleDetail } from "@/lib/fleet/server/vehicle-detail";
import {
  VehicleDetailsPage,
  vehicleDetailMetadata,
} from "@/components/fleet/vehicle-details-page";

type Props = {
  params: Promise<{ slug: string }>;
};

const load = cache((slug: string) => getVehicleDetail(slug));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const result = await load(slug);
  if (result.status !== "found") {
    return { title: "Vehicle Not Found", robots: { index: false } };
  }
  return vehicleDetailMetadata(result.vehicle, `/fleet/${result.vehicle.slug}`);
}

export default async function FleetVehiclePage({ params }: Props) {
  const { slug } = await params;
  const result = await load(slug);

  if (result.status === "redirect") {
    permanentRedirect(`/fleet/${encodeURIComponent(result.redirectSlug)}`);
  }
  if (result.status !== "found") notFound();

  return <VehicleDetailsPage vehicle={result.vehicle} path={`/fleet/${result.vehicle.slug}`} />;
}
