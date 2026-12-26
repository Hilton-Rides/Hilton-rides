/**
 * Pure XML sitemap builder (Requirement 26.3): the public static routes plus
 * the details page of every non-inactive vehicle.
 */
import type { MetadataRoute } from "next";
import type { VehicleStatus } from "@/lib/availability/core";
import { vehiclePath } from "@/lib/utils/fleet-url";
import { absoluteUrl } from "./metadata";

type SitemapEntry = MetadataRoute.Sitemap[number];
type ChangeFrequency = NonNullable<SitemapEntry["changeFrequency"]>;

export interface SitemapVehicle {
  id: string;
  slug: string | null;
  status: VehicleStatus;
  updatedAt: string | null;
  createdAt: string | null;
}

interface StaticRoute {
  path: string;
  changeFrequency: ChangeFrequency;
  priority: number;
  /** Content follows the fleet, so lastModified is the newest vehicle change. */
  fleetDriven?: boolean;
}

export const STATIC_SITEMAP_ROUTES: readonly StaticRoute[] = [
  { path: "/", changeFrequency: "daily", priority: 1.0, fleetDriven: true },
  { path: "/vehicles", changeFrequency: "daily", priority: 0.9, fleetDriven: true },
  { path: "/vehicles/compare", changeFrequency: "weekly", priority: 0.6 },
  { path: "/about", changeFrequency: "monthly", priority: 0.7 },
  { path: "/services", changeFrequency: "monthly", priority: 0.8 },
  { path: "/how-it-works", changeFrequency: "monthly", priority: 0.6 },
  { path: "/why-choose-us", changeFrequency: "monthly", priority: 0.6 },
  { path: "/contact", changeFrequency: "monthly", priority: 0.7 },
  { path: "/faq", changeFrequency: "monthly", priority: 0.6 },
  { path: "/login", changeFrequency: "yearly", priority: 0.3 },
  { path: "/register", changeFrequency: "yearly", priority: 0.3 },
  { path: "/legal/terms", changeFrequency: "yearly", priority: 0.3 },
  { path: "/legal/privacy", changeFrequency: "yearly", priority: 0.3 },
  { path: "/legal/cookies", changeFrequency: "yearly", priority: 0.3 },
];

function parseDate(value: string | null): Date | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

const lastModifiedOf = (v: SitemapVehicle): Date | null =>
  parseDate(v.updatedAt) ?? parseDate(v.createdAt);

/** Static routes, then one entry per non-inactive vehicle at its canonical URL. */
export function buildSitemap(
  vehicles: readonly SitemapVehicle[],
  base: string,
): MetadataRoute.Sitemap {
  const publicVehicles = vehicles.filter((v) => v.status !== "inactive");

  let newest: Date | null = null;
  for (const v of publicVehicles) {
    const date = lastModifiedOf(v);
    if (date && (!newest || date > newest)) newest = date;
  }

  const staticEntries: MetadataRoute.Sitemap = STATIC_SITEMAP_ROUTES.map((route) => ({
    url: absoluteUrl(route.path, base),
    ...(route.fleetDriven && newest ? { lastModified: newest } : {}),
    changeFrequency: route.changeFrequency,
    priority: route.priority,
  }));

  const seen = new Set<string>();
  const vehicleEntries: MetadataRoute.Sitemap = [];
  for (const v of publicVehicles) {
    const url = absoluteUrl(vehiclePath({ id: v.id, current_slug: v.slug }), base);
    if (seen.has(url)) continue;
    seen.add(url);
    const lastModified = lastModifiedOf(v);
    vehicleEntries.push({
      url,
      ...(lastModified ? { lastModified } : {}),
      changeFrequency: "weekly",
      priority: 0.8,
    });
  }

  return [...staticEntries, ...vehicleEntries];
}
