/**
 * Fleet listing loader (Requirements 15.8, 16.2, 16.4-16.6, 17.3-17.9).
 * Builds one vehicles query from a FleetQuery (filter to SQL, sort to ORDER BY
 * with an id tiebreak, escaped search, category join), then attaches batched
 * availability, popularity and resolved main images.
 */
import "server-only";
import { createClient } from "@/lib/supabase/server";
import { createServiceRoleClient } from "@/lib/supabase/service";
import { filterCategorySlugs } from "@/lib/fleet/filter";
import { escapeLikePattern } from "@/lib/fleet/query";
import { compareForSort } from "@/lib/fleet/sort";
import { selectAvailabilityWindow } from "@/lib/fleet/availability-status";
import type { FleetQuery, FleetSort, VehicleListItem } from "@/lib/fleet/types";
import { getBatchAvailability } from "@/lib/fleet/server/availability";
import { resolveImageRef } from "@/lib/images/resolver";
import type { ResolvedImage } from "@/lib/images/types";

const DAY_MS = 24 * 3_600_000;
const POPULARITY_WINDOW_DAYS = 180;
const POPULARITY_STATUSES = ["confirmed", "assigned", "active", "in_progress", "completed"];

/** Wrap a value for a PostgREST `or()` filter: quoted, with `\` and `"` escaped. */
function quoteForOrFilter(value: string): string {
  return `"${value.replace(/[\\"]/g, (c) => `\\${c}`)}"`;
}

/** SQL ordering per sort; popularity needs a booking count, so it is applied after the fetch. */
function applyOrder(query: any, sort: FleetSort): any {
  switch (sort) {
    case "price-asc":
      return query
        .order("price_per_day", { ascending: true, nullsFirst: false })
        .order("id", { ascending: true });
    case "price-desc":
      return query
        .order("price_per_day", { ascending: false, nullsFirst: false })
        .order("id", { ascending: true });
    case "newest":
      return query
        .order("created_at", { ascending: false })
        .order("id", { ascending: true });
    case "popular":
    case "recommended":
    default:
      return query
        .order("is_featured", { ascending: false })
        .order("created_at", { ascending: false })
        .order("id", { ascending: true });
  }
}

function parseDate(iso: string | undefined): Date | null {
  if (!iso) return null;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : d;
}

async function getPopularityCounts(ids: string[], now: Date): Promise<Map<string, number>> {
  const counts = new Map<string, number>();
  if (ids.length === 0) return counts;
  // Service role: RLS hides other customers' bookings; only counts leave this function.
  const supabase = createServiceRoleClient() as any;
  const since = new Date(now.getTime() - POPULARITY_WINDOW_DAYS * DAY_MS).toISOString();
  const { data, error } = await supabase
    .from("bookings")
    .select("vehicle_id")
    .in("vehicle_id", ids)
    .in("status", POPULARITY_STATUSES)
    .gte("created_at", since);
  if (error) {
    console.error("Error fetching popularity counts:", error);
    throw new Error("Failed to fetch booking popularity");
  }
  for (const row of data ?? []) {
    counts.set(row.vehicle_id, (counts.get(row.vehicle_id) ?? 0) + 1);
  }
  return counts;
}

/** Main image: the primary row when valid, else the first valid row by display order. */
function pickMainImage(rows: any[] | null | undefined, vehicleId: string): ResolvedImage | null {
  const sorted = [...(rows ?? [])].sort(
    (a, b) =>
      Number(b.is_primary === true) - Number(a.is_primary === true) ||
      (a.display_order ?? 0) - (b.display_order ?? 0),
  );
  for (const row of sorted) {
    const resolved = resolveImageRef(row.image_url);
    if (resolved) return resolved;
    console.warn(`Excluded invalid image reference for vehicle ${vehicleId}: ${row.id}`);
  }
  return null;
}

const nonEmpty = (v: unknown): string | null =>
  typeof v === "string" && v.trim() !== "" ? v.trim() : null;

export async function getFleetListing(
  query: FleetQuery,
  now: Date = new Date(),
): Promise<VehicleListItem[]> {
  const supabase = (await createClient()) as any;
  const slugs = filterCategorySlugs(query.category);

  // `!inner` makes the category join a filter for category-based filters.
  const categoryJoin = slugs
    ? "category:vehicle_categories!inner(name, slug)"
    : "category:vehicle_categories(name, slug)";
  let q = supabase
    .from("vehicles")
    .select(`*, ${categoryJoin}, images:vehicle_images(id, image_url, display_order, is_primary)`)
    .neq("status", "inactive");

  if (slugs) q = q.in("category.slug", slugs as string[]);
  else if (query.category === "electric") q = q.ilike("fuel_type", "electric");
  else if (query.category === "chauffeur") q = q.eq("chauffeur_available", true);

  // Every whitespace-separated term must match brand or model.
  for (const term of query.q.split(/\s+/).filter(Boolean)) {
    const pattern = quoteForOrFilter(`%${escapeLikePattern(term)}%`);
    q = q.or(`brand.ilike.${pattern},model.ilike.${pattern}`);
  }

  q = applyOrder(q, query.sort);

  const { data, error } = await q;
  if (error) {
    console.error("Error fetching fleet listing:", error);
    throw new Error("Failed to fetch fleet listing");
  }
  const rows: any[] = data ?? [];
  if (rows.length === 0) return [];

  const window = selectAvailabilityWindow(parseDate(query.pickupAt), parseDate(query.returnAt), now);
  const items = await toListItems(rows, window, now);

  // Final deterministic order (samples last for price sorts, popularity, id tiebreak).
  return items.sort(compareForSort(query.sort));
}

/** Selected columns for listing rows (vehicle, category, images). */
const LISTING_SELECT =
  "*, category:vehicle_categories(name, slug), images:vehicle_images(id, image_url, display_order, is_primary)";

/**
 * Up to `limit` other non-inactive vehicles of the same Vehicle_Category, in
 * Recommended order, for the details page (Requirement 19.12).
 */
export async function getRelatedVehicles(
  vehicleId: string,
  categoryId: string | null,
  limit = 4,
  now: Date = new Date(),
): Promise<VehicleListItem[]> {
  if (!categoryId || limit <= 0) return [];
  const supabase = (await createClient()) as any;
  const { data, error } = await applyOrder(
    supabase
      .from("vehicles")
      .select(LISTING_SELECT)
      .eq("category_id", categoryId)
      .neq("id", vehicleId)
      .neq("status", "inactive"),
    "recommended",
  );
  if (error) {
    console.error("Error fetching related vehicles:", error);
    throw new Error("Failed to fetch related vehicles");
  }
  const rows: any[] = data ?? [];
  if (rows.length === 0) return [];
  const window = selectAvailabilityWindow(null, null, now);
  const items = await toListItems(rows, window, now);
  return items.sort(compareForSort("recommended")).slice(0, limit);
}

/**
 * Card data for the given non-inactive vehicles, in the order of `ids`
 * (used by the dashboard favourites list, Requirement 18.6). Unknown or
 * inactive ids are skipped.
 */
export async function getVehiclesByIds(
  ids: string[],
  now: Date = new Date(),
): Promise<VehicleListItem[]> {
  if (ids.length === 0) return [];
  const supabase = (await createClient()) as any;
  const { data, error } = await supabase
    .from("vehicles")
    .select(LISTING_SELECT)
    .in("id", ids)
    .neq("status", "inactive");
  if (error) {
    console.error("Error fetching vehicles by id:", error);
    throw new Error("Failed to fetch vehicles");
  }
  const rows: any[] = data ?? [];
  if (rows.length === 0) return [];
  const window = selectAvailabilityWindow(null, null, now);
  const items = await toListItems(rows, window, now);
  const position = new Map(ids.map((id, i) => [id, i]));
  return items.sort((a, b) => (position.get(a.id) ?? 0) - (position.get(b.id) ?? 0));
}

/** Attach batched availability, popularity and resolved main images to vehicle rows. */
async function toListItems(
  rows: any[],
  window: ReturnType<typeof selectAvailabilityWindow>,
  now: Date,
): Promise<VehicleListItem[]> {
  const ids = rows.map((r) => r.id as string);
  const [availability, popularity] = await Promise.all([
    getBatchAvailability(ids, window, now),
    getPopularityCounts(ids, now),
  ]);

  return rows.map((v): VehicleListItem => {
    const category = Array.isArray(v.category) ? v.category[0] : v.category;
    return {
      id: v.id,
      slug: v.current_slug ?? v.id,
      brand: v.brand,
      model: v.model,
      year: v.year,
      status: v.status,
      categoryName: category?.name ?? null,
      categorySlug: category?.slug ?? null,
      pricePerDay: typeof v.price_per_day === "number" ? v.price_per_day : null,
      isSample: v.is_sample === true,
      isFeatured: v.is_featured === true,
      popularityCount: popularity.get(v.id) ?? 0,
      createdAt: v.created_at,
      fuelType: nonEmpty(v.fuel_type),
      transmission: v.transmission,
      passengers: v.passengers,
      luggageCapacity: v.luggage_capacity ?? null,
      airConditioning: typeof v.air_conditioning === "boolean" ? v.air_conditioning : null,
      chauffeurAvailable: v.chauffeur_available === true,
      description: v.description ?? null,
      mainImage: pickMainImage(v.images, v.id),
      availability: availability.get(v.id) ?? "unavailable",
    };
  });
}
