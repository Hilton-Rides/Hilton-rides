import type { MetadataRoute } from "next";
import { unstable_rethrow } from "next/navigation";
import { buildSitemap, type SitemapVehicle } from "@/lib/seo/sitemap";
import { siteUrl } from "@/lib/seo/metadata";
import { loadSitemapVehicles } from "@/lib/seo/server/sitemap-vehicles";

/**
 * XML sitemap (Requirement 26.3): public static routes plus every non-inactive
 * vehicle's details page. When the database is unreachable the static routes
 * are still served.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  let vehicles: SitemapVehicle[] = [];
  try {
    vehicles = await loadSitemapVehicles();
  } catch (error) {
    // Let Next's dynamic-rendering signal (cookies() during prerender) propagate.
    unstable_rethrow(error);
    console.error("Sitemap vehicles unavailable:", error);
  }
  return buildSitemap(vehicles, siteUrl());
}
