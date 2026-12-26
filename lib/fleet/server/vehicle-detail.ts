/**
 * Vehicle details loader (Requirements 19.1, 19.13).
 * Reads every attribute from the vehicle record: vehicle, category, Gallery_Set,
 * specifications, feature lists and public availability intervals. Slug lookup
 * follows `decideSlugRoute`, so historical slugs redirect and inactive vehicles
 * are reported as gone.
 */
import "server-only";

import { createClient } from "@/lib/supabase/server";
import {
  toCalendarIntervals,
  type PublicInterval,
  type VehicleStatus,
} from "@/lib/availability/core";
import { getBusyIntervals } from "@/lib/services/availability.service";
import { classifyAvailability, selectAvailabilityWindow } from "@/lib/fleet/availability-status";
import type { AvailabilityStatus } from "@/lib/fleet/types";
import { buildGallerySet } from "@/lib/images/gallery-set";
import type {
  GallerySetItem,
  ImageAttribution,
  ImageView,
  VehicleImageRow,
} from "@/lib/images/types";
import { IMAGE_VIEWS } from "@/lib/images/types";
import { decideSlugRoute, isUuid } from "@/lib/utils/vehicle-route";

export interface VehicleDetailSpecs {
  passengers: number;
  luggageCapacity: number | null;
  transmission: string;
  fuelType: string | null;
  engine: string | null;
  driveType: string | null;
  airConditioning: boolean | null;
}

export interface VehicleDetail {
  id: string;
  slug: string;
  brand: string;
  model: string;
  year: number;
  status: VehicleStatus;
  description: string | null;
  /** Daily rate in Naira; null for a sample "rate on request". */
  pricePerDay: number | null;
  isSample: boolean;
  isFeatured: boolean;
  chauffeurAvailable: boolean;
  selfDriveAvailable: boolean;
  category: { id: string; name: string; slug: string } | null;
  gallery: GallerySetItem[];
  specs: VehicleDetailSpecs;
  /** Per-spec source URLs for sample vehicles. */
  specSources: Record<string, unknown>;
  features: string[];
  safetyFeatures: string[];
  rentalConditions: string[];
  availability: AvailabilityStatus;
  /** Start, end and kind only; no customer or booking identifiers. */
  availabilityIntervals: PublicInterval[];
}

export type VehicleDetailResult =
  | { status: "found"; vehicle: VehicleDetail }
  | { status: "redirect"; redirectSlug: string }
  | { status: "gone" }
  | { status: "notFound" };

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

const nonEmptyText = (v: unknown): string | null =>
  typeof v === "string" && v.trim() !== "" ? v.trim() : null;

/** Accepts string[] (or an array of `{ name | label | title }`), drops blanks and duplicates. */
function toStringList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const out: string[] = [];
  for (const item of value) {
    const text = isRecord(item)
      ? nonEmptyText(item.name ?? item.label ?? item.title)
      : nonEmptyText(item);
    if (text && !out.includes(text)) out.push(text);
  }
  return out;
}

const firstList = (...candidates: unknown[]): string[] => {
  for (const c of candidates) {
    const list = toStringList(c);
    if (list.length > 0) return list;
  }
  return [];
};

function toAttribution(value: unknown): ImageAttribution | null {
  if (!isRecord(value)) return null;
  const { author, licence, licenceUrl, sourceUrl } = value;
  if (
    typeof author !== "string" ||
    typeof licence !== "string" ||
    typeof licenceUrl !== "string" ||
    typeof sourceUrl !== "string"
  ) {
    return null;
  }
  return { author, licence, licenceUrl, sourceUrl };
}

const toImageView = (value: unknown): ImageView | null =>
  typeof value === "string" && (IMAGE_VIEWS as readonly string[]).includes(value)
    ? (value as ImageView)
    : null;

/** Resolve a requested slug to a vehicle id, following vehicle_slugs history. */
async function resolveSlug(
  supabase: any,
  slug: string,
): Promise<{ decision: ReturnType<typeof decideSlugRoute>; vehicleId: string | null }> {
  const { data: current, error: currentError } = await supabase
    .from("vehicles")
    .select("id, status")
    .eq("current_slug", slug)
    .maybeSingle();
  if (currentError) {
    console.error("Error fetching vehicle by slug:", currentError);
    throw new Error("Failed to fetch vehicle");
  }
  if (current) {
    return {
      decision: decideSlugRoute({ currentMatch: { status: current.status }, historical: null }),
      vehicleId: current.id,
    };
  }

  const { data: row, error: slugError } = await supabase
    .from("vehicle_slugs")
    // Two FKs link these tables (vehicle_slugs.vehicle_id and vehicles.current_slug);
    // name the history one or PostgREST rejects the embed (PGRST201).
    .select("is_current, vehicle:vehicles!vehicle_slugs_vehicle_id_fkey(id, status, current_slug)")
    .eq("slug", slug)
    .maybeSingle();
  if (slugError) {
    console.error("Error fetching vehicle slug history:", slugError);
    throw new Error("Failed to fetch vehicle");
  }
  const vehicle = Array.isArray(row?.vehicle) ? row.vehicle[0] : row?.vehicle;
  if (!row || !vehicle) {
    return { decision: decideSlugRoute({ currentMatch: null, historical: null }), vehicleId: null };
  }
  return {
    decision: decideSlugRoute({
      currentMatch: null,
      historical: {
        status: vehicle.status,
        currentSlug: vehicle.current_slug,
        slugIsCurrent: row.is_current,
      },
    }),
    vehicleId: vehicle.id,
  };
}

/**
 * Load everything the details page needs for `slug`.
 * `now` is injectable for deterministic availability.
 */
export async function getVehicleDetail(
  slug: string,
  now: Date = new Date(),
): Promise<VehicleDetailResult> {
  const supabase = (await createClient()) as any;

  const { decision, vehicleId } = await resolveSlug(supabase, slug);
  if (decision.status === "notFound") return { status: "notFound" };
  if (decision.status === "gone") return { status: "gone" };
  if (decision.status === "redirect") {
    return { status: "redirect", redirectSlug: decision.redirectSlug };
  }
  if (!vehicleId) return { status: "notFound" };

  return loadVehicleDetail(supabase, vehicleId, slug, now);
}

/**
 * Load the details for a vehicle id. Serves the legacy `/vehicles/{id}` URL
 * for a vehicle that has no slug yet, so card links that fall back to the id
 * still resolve. Non-UUID ids are not found; inactive vehicles are gone.
 */
export async function getVehicleDetailById(
  id: string,
  now: Date = new Date(),
): Promise<VehicleDetailResult> {
  if (!isUuid(id)) return { status: "notFound" };
  const supabase = (await createClient()) as any;
  return loadVehicleDetail(supabase, id, id, now);
}

async function loadVehicleDetail(
  supabase: any,
  vehicleId: string,
  slug: string,
  now: Date,
): Promise<VehicleDetailResult> {
  const [vehicleRes, imagesRes, busy] = await Promise.all([
    supabase
      .from("vehicles")
      .select("*, category:vehicle_categories(id, name, slug)")
      .eq("id", vehicleId)
      .maybeSingle(),
    supabase
      .from("vehicle_images")
      .select("*")
      .eq("vehicle_id", vehicleId)
      .order("display_order", { ascending: true }),
    getBusyIntervals(vehicleId, now),
  ]);

  if (vehicleRes.error) {
    console.error("Error fetching vehicle:", vehicleRes.error);
    return { status: "notFound" };
  }
  if (!vehicleRes.data) return { status: "notFound" };
  // Staff can read inactive vehicles through RLS; they are still not public.
  if (vehicleRes.data.status === "inactive") return { status: "gone" };
  if (imagesRes.error) {
    console.error("Error fetching vehicle images:", imagesRes.error);
    throw new Error("Failed to fetch vehicle images");
  }

  const v = vehicleRes.data;
  const category = Array.isArray(v.category) ? v.category[0] : v.category;
  const specifications = isRecord(v.specifications) ? v.specifications : {};
  const featuresJson = isRecord(v.features) ? v.features : {};

  const imageRows: VehicleImageRow[] = (imagesRes.data ?? []).map((r: any) => ({
    id: r.id,
    imageUrl: r.image_url,
    displayOrder: r.display_order,
    isPrimary: r.is_primary,
    imageView: toImageView(r.image_view),
    attribution: toAttribution(r.attribution),
  }));
  const gallery = buildGallerySet(imageRows, {
    onInvalid: (row) =>
      console.warn(`Excluded invalid image reference for vehicle ${vehicleId}: ${row.id}`),
  });

  const window = selectAvailabilityWindow(null, null, now);
  const availability = classifyAvailability({ id: vehicleId, status: v.status }, busy, window, now);

  return {
    status: "found",
    vehicle: {
      id: v.id,
      slug: v.current_slug ?? slug,
      brand: v.brand,
      model: v.model,
      year: v.year,
      status: v.status,
      description: v.description ?? null,
      pricePerDay: typeof v.price_per_day === "number" ? v.price_per_day : null,
      isSample: v.is_sample === true,
      isFeatured: v.is_featured === true,
      chauffeurAvailable: v.chauffeur_available === true,
      selfDriveAvailable: v.self_drive_available === true,
      category: category ? { id: category.id, name: category.name, slug: category.slug } : null,
      gallery,
      specs: {
        passengers: v.passengers,
        luggageCapacity: v.luggage_capacity ?? null,
        transmission: v.transmission,
        fuelType: nonEmptyText(v.fuel_type),
        engine: nonEmptyText(specifications.engine),
        driveType: nonEmptyText(specifications.driveType ?? specifications.drive_type),
        airConditioning: typeof v.air_conditioning === "boolean" ? v.air_conditioning : null,
      },
      specSources: isRecord(v.spec_sources) ? v.spec_sources : {},
      features: firstList(
        v.features,
        featuresJson.key,
        featuresJson.keyFeatures,
        featuresJson.features,
        specifications.features,
      ),
      safetyFeatures: firstList(
        featuresJson.safety,
        featuresJson.safetyFeatures,
        specifications.safetyFeatures,
        specifications.safety_features,
        specifications.safety,
      ),
      rentalConditions: firstList(
        featuresJson.conditions,
        featuresJson.rentalConditions,
        specifications.rentalConditions,
        specifications.rental_conditions,
        specifications.conditions,
      ),
      availability,
      availabilityIntervals: toCalendarIntervals(busy, now),
    },
  };
}
