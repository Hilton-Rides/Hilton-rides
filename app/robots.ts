import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/seo/metadata";

/** Public, indexable routes (Requirement 26.1). `/fleet/` covers every vehicle page. */
const ROBOTS_ALLOW = [
  "/",
  "/vehicles",
  "/fleet/",
  "/about",
  "/services",
  "/how-it-works",
  "/why-choose-us",
  "/contact",
  "/faq",
  "/legal/",
];

/**
 * Signed-in areas, the booking flow (including `/booking/payment` and the
 * confirmation page), guest booking lookups, API routes and the auth callback.
 */
const ROBOTS_DISALLOW = [
  "/admin",
  "/dashboard",
  "/booking/",
  "/guest/booking",
  "/api/",
  "/auth/callback",
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: ROBOTS_ALLOW, disallow: ROBOTS_DISALLOW }],
    sitemap: `${siteUrl()}/sitemap.xml`,
  };
}
