/**
 * Loads the vehicle rows the sitemap needs (Requirement 26.3). Inactive
 * vehicles are excluded in the query; `buildSitemap` filters them again.
 */
import "server-only";

import { createClient } from "@/lib/supabase/server";
import type { SitemapVehicle } from "@/lib/seo/sitemap";

export async function loadSitemapVehicles(): Promise<SitemapVehicle[]> {
  const supabase = (await createClient()) as any;
  const { data, error } = await supabase
    .from("vehicles")
    .select("id, current_slug, status, updated_at, created_at")
    .neq("status", "inactive")
    .order("created_at", { ascending: true });
  if (error) throw new Error(`Failed to load sitemap vehicles: ${error.message}`);
  return (data ?? []).map((row: any) => ({
    id: row.id,
    slug: row.current_slug ?? null,
    status: row.status,
    updatedAt: row.updated_at ?? null,
    createdAt: row.created_at ?? null,
  }));
}
