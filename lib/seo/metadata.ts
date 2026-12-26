/**
 * Pure SEO metadata builders (Requirement 26.1). Each public page gets a unique
 * title and meta description, a canonical URL, Open Graph tags and a Twitter
 * card. Paths are site-relative; Next.js resolves them against `metadataBase`
 * set in the root layout.
 */
import type { Metadata } from "next";
import type { VehicleDetail } from "@/lib/fleet/server/vehicle-detail";

export const SITE_NAME = "Hilton-Rides";
export const DEFAULT_SITE_URL = "https://hilton-rides.com";
/** Search engines show roughly this many characters of a meta description. */
export const MAX_DESCRIPTION_LENGTH = 160;
export const DEFAULT_VEHICLE_OG_IMAGE = "/images/og-vehicle-default.png";

/** Absolute site origin without a trailing slash. */
export function siteUrl(value: string | undefined = process.env.NEXT_PUBLIC_SITE_URL): string {
  const base = value?.trim() || DEFAULT_SITE_URL;
  return base.replace(/\/+$/, "");
}

/** Turns a site-relative path into an absolute URL; absolute URLs pass through. */
export function absoluteUrl(pathOrUrl: string, base: string = siteUrl()): string {
  if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl;
  const path = pathOrUrl.startsWith("/") ? pathOrUrl : `/${pathOrUrl}`;
  return path === "/" ? base : `${base}${path}`;
}

/**
 * Collapses whitespace and cuts the text to at most `max` characters, on a word
 * boundary when one exists, ending with an ellipsis when shortened.
 */
export function truncateDescription(text: string, max: number = MAX_DESCRIPTION_LENGTH): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max - 1);
  const lastSpace = cut.lastIndexOf(" ");
  const head = lastSpace > max / 2 ? cut.slice(0, lastSpace) : cut;
  return `${head.replace(/[\s,;:.\-–—]+$/, "")}…`;
}

export interface SeoImage {
  url: string;
  alt: string;
  width?: number;
  height?: number;
}

export interface PageSeoInput {
  /** Full document title, used as-is (layout title templates do not apply). */
  title: string;
  description: string;
  /** Canonical site-relative path, e.g. `/about`. */
  path: string;
  image: SeoImage;
  type?: "website" | "article";
}

/** Metadata with title, description, canonical URL, Open Graph and Twitter card. */
export function buildPageMetadata(input: PageSeoInput): Metadata {
  const description = truncateDescription(input.description);
  const { title, path, image } = input;
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: path },
    openGraph: {
      // Page-level openGraph replaces the layout's, so repeat the site fields.
      siteName: SITE_NAME,
      locale: "en_NG",
      type: input.type ?? "website",
      title,
      description,
      url: path,
      images: [image],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [image.url],
    },
  };
}

const SITE_OG_IMAGE: SeoImage = {
  url: "/images/og-image.png",
  width: 1200,
  height: 630,
  alt: "Hilton-Rides luxury car rental in Abuja",
};

const FLEET_OG_IMAGE: SeoImage = {
  url: "/images/og-fleet.png",
  width: 1200,
  height: 630,
  alt: "The Hilton-Rides fleet",
};

export type StaticSeoPage = "home" | "fleet" | "about" | "services";

/** SEO copy for the static public pages. Titles and descriptions are unique. */
export const STATIC_PAGE_SEO: Record<StaticSeoPage, PageSeoInput> = {
  home: {
    title: "Hilton-Rides | Luxury Car Rental in Abuja",
    description:
      "Luxury car rental and chauffeur service for Transcorp Hilton Abuja guests. Book premium sedans, SUVs and group vehicles online.",
    path: "/",
    image: SITE_OG_IMAGE,
  },
  fleet: {
    title: "Our Fleet | Hilton-Rides",
    description:
      "Browse the Hilton-Rides fleet of luxury sedans, SUVs, electric and group vehicles for self-drive or chauffeured rental in Abuja.",
    path: "/vehicles",
    image: FLEET_OG_IMAGE,
  },
  about: {
    title: "About Us | Hilton-Rides",
    description:
      "Hilton-Rides is a luxury car rental and chauffeur service for guests of Transcorp Hilton Abuja and authorised business customers.",
    path: "/about",
    image: SITE_OG_IMAGE,
  },
  services: {
    title: "Our Services | Hilton-Rides",
    description:
      "Chauffeur services, airport transfers, corporate travel, hourly hire and self-drive rental from Hilton-Rides, serving Transcorp Hilton Abuja guests.",
    path: "/services",
    image: SITE_OG_IMAGE,
  },
};

export function staticPageMetadata(page: StaticSeoPage): Metadata {
  return buildPageMetadata(STATIC_PAGE_SEO[page]);
}

export type VehicleSeoSource = Pick<
  VehicleDetail,
  "brand" | "model" | "year" | "description" | "category" | "gallery"
>;

/** The vehicle's main gallery image, falling back to the first image. */
export function vehicleMainImageUrl(vehicle: Pick<VehicleDetail, "gallery">): string | null {
  const main = vehicle.gallery.find((item) => item.isMain) ?? vehicle.gallery[0];
  return main?.url ?? null;
}

/** Metadata for a Vehicle_Details_Page served at `path`. */
export function buildVehicleMetadata(vehicle: VehicleSeoSource, path: string): Metadata {
  const name = `${vehicle.year} ${vehicle.brand} ${vehicle.model}`;
  const ownDescription = vehicle.description?.trim();
  const description =
    ownDescription ||
    `Rent the ${name}${vehicle.category ? ` (${vehicle.category.name})` : ""} from Hilton-Rides in Abuja. View photos, specifications, rates and availability.`;
  return buildPageMetadata({
    title: `${name} | Fleet | ${SITE_NAME}`,
    description,
    path,
    image: { url: vehicleMainImageUrl(vehicle) ?? DEFAULT_VEHICLE_OG_IMAGE, alt: name },
  });
}
