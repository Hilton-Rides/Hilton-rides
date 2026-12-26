/**
 * Pure helpers for vehicle slug routing (Requirements 5.9-5.14).
 * No I/O here so the decision rules can be tested without a database.
 */

import type { VehicleStatus } from "@/types/database.types";

/** What a slug lookup found. `null` means no such row. */
export interface SlugLookupFacts {
  /** The vehicle whose `current_slug` equals the requested slug, if any. */
  currentMatch: { status: VehicleStatus } | null;
  /** The vehicle reached through a `vehicle_slugs` row for the slug, if any. */
  historical: {
    status: VehicleStatus;
    currentSlug: string | null;
    slugIsCurrent: boolean;
  } | null;
}

export type SlugRouteDecision =
  | { status: "found" }
  | { status: "redirect"; redirectSlug: string }
  | { status: "notFound" }
  | { status: "gone" };

/**
 * Decides the response for `/fleet/{slug}`.
 * - current slug of an active vehicle: found
 * - old slug of an active vehicle: redirect to its current slug
 * - any slug of an inactive vehicle: gone (410)
 * - slug that never existed: notFound (404)
 */
export function decideSlugRoute(facts: SlugLookupFacts): SlugRouteDecision {
  if (facts.currentMatch) {
    return facts.currentMatch.status === "inactive"
      ? { status: "gone" }
      : { status: "found" };
  }

  const old = facts.historical;
  if (!old) return { status: "notFound" };
  if (old.status === "inactive") return { status: "gone" };
  if (old.currentSlug && !old.slugIsCurrent) {
    return { status: "redirect", redirectSlug: old.currentSlug };
  }
  // A current slug row whose vehicle.current_slug is not yet synced.
  if (old.slugIsCurrent) return { status: "found" };
  return { status: "notFound" };
}

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: string): boolean {
  return UUID_PATTERN.test(value);
}

/**
 * Returns the slug segment when `pathname` is `/fleet/{slug}` (exactly one
 * segment, optional trailing slash), otherwise null.
 */
export function extractFleetSlug(pathname: string): string | null {
  const match = /^\/fleet\/([^/]+)\/?$/.exec(pathname);
  if (!match) return null;
  try {
    return decodeURIComponent(match[1]);
  } catch {
    return null;
  }
}

/** Friendly HTML body for HTTP 410 responses on inactive vehicles. */
export function goneHtml(): string {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>Vehicle no longer available | Hilton-Rides</title>
</head>
<body style="font-family:system-ui,sans-serif;max-width:32rem;margin:6rem auto;padding:0 1rem;text-align:center">
<h1>This vehicle is no longer available</h1>
<p>It has been permanently removed from our fleet.</p>
<p><a href="/vehicles">Browse our current fleet</a></p>
</body>
</html>`;
}
