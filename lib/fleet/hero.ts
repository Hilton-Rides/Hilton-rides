/** Hero_Carousel slide selection and slide view model (Requirements 9.1-9.5). Pure. */
import { imageAlt } from "@/lib/images/gallery-set";
import { vehiclePath } from "@/lib/utils/fleet-url";
import { buildSpecList, cardCta } from "./card";
import { compareForSort, type Sortable } from "./sort";
import type { VehicleListItem } from "./types";

export const HERO_MAX_SLIDES = 6;
export const HERO_DESCRIPTION_MAX = 160;

export type HeroCandidate = Sortable & Pick<VehicleListItem, "mainImage">;

/** Featured vehicles with a valid image, in Recommended order, at most 6. */
export function selectHeroSlides<T extends HeroCandidate>(
  vehicles: readonly T[],
  limit: number = HERO_MAX_SLIDES,
): T[] {
  const max = Math.min(HERO_MAX_SLIDES, Math.max(0, Math.floor(limit)));
  return vehicles
    .filter((v) => v.isFeatured && v.mainImage != null)
    .sort(compareForSort("recommended"))
    .slice(0, max);
}

export type HeroSpecKey = "passengers" | "transmission" | "fuel";

/**
 * One hero slide as passed from the server page to the HeroCarousel island.
 * Every field is a plain string, number or boolean so it serialises across
 * the Server/Client boundary (Requirement 24.1).
 */
export interface HeroSlide {
  id: string;
  /** "Brand Model". */
  title: string;
  year: number;
  /** Vehicle_Category label; null when the vehicle has no category. */
  categoryLabel: string | null;
  /** At most 160 characters; null when the vehicle has no description. */
  description: string | null;
  /** Passengers, transmission and fuel type, omitting empty values. */
  specs: Array<{ key: HeroSpecKey; label: string; value: string }>;
  /** Daily rate in the Business_Locale, or "Rate on request" for samples. */
  priceLabel: string;
  isSample: boolean;
  image: { src: string; alt: string };
  /** Vehicle_Details_Page URL. */
  detailsHref: string;
  /** Book Now into the booking flow, or Enquire to /contact for samples. */
  primaryCta: { kind: "book" | "enquire"; label: string; href: string };
}

const HERO_SPEC_KEYS: ReadonlySet<string> = new Set<HeroSpecKey>([
  "passengers",
  "transmission",
  "fuel",
]);

/**
 * Collapse whitespace and cap at `max` characters. Longer text is cut at the
 * last word boundary and ends with an ellipsis; the result never exceeds `max`.
 */
export function truncateDescription(
  text: string | null | undefined,
  max: number = HERO_DESCRIPTION_MAX,
): string | null {
  if (typeof text !== "string") return null;
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean === "") return null;
  if (clean.length <= max) return clean;
  const head = clean.slice(0, max - 1);
  const lastSpace = head.lastIndexOf(" ");
  const cut = (lastSpace > 0 ? head.slice(0, lastSpace) : head).replace(/[\s.,;:!?-]+$/, "");
  return `${cut}…`;
}

/** The details page URL for a listing item (slug falls back to the id). */
function detailsHref(v: Pick<VehicleListItem, "id" | "slug">): string {
  return vehiclePath({ id: v.id, current_slug: v.slug && v.slug !== v.id ? v.slug : null });
}

/**
 * Build the slide view model. Returns null when the vehicle has no valid main
 * image, so a slide is never rendered without a real photograph.
 */
export function toHeroSlide(v: VehicleListItem): HeroSlide | null {
  if (!v.mainImage) return null;
  const cta = cardCta(v);
  const title = `${v.brand} ${v.model}`;
  const href = detailsHref(v);
  const primaryCta: HeroSlide["primaryCta"] =
    cta.kind === "enquire"
      ? {
          kind: "enquire",
          label: "Enquire",
          href: `/contact?${new URLSearchParams({ vehicle: v.slug || v.id }).toString()}`,
        }
      : { kind: "book", label: "Book Now", href: `/booking/${encodeURIComponent(v.id)}` };

  return {
    id: v.id,
    title,
    year: v.year,
    categoryLabel: v.categoryName?.trim() || null,
    description: truncateDescription(v.description),
    specs: buildSpecList(v)
      .filter((s) => HERO_SPEC_KEYS.has(s.key))
      .map((s) => ({ key: s.key as HeroSpecKey, label: s.label, value: s.value })),
    priceLabel: cta.priceLabel,
    isSample: v.isSample,
    image: { src: v.mainImage.url, alt: imageAlt(v) },
    detailsHref: href,
    primaryCta,
  };
}

/** Select and map hero slides from a fleet listing. */
export function buildHeroSlides(vehicles: readonly VehicleListItem[]): HeroSlide[] {
  return selectHeroSlides(vehicles)
    .map(toHeroSlide)
    .filter((s): s is HeroSlide => s !== null);
}
