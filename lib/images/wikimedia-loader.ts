/**
 * `next/image` loader for Wikimedia Commons images.
 *
 * The Next image optimizer fetches remote images server-side, and Wikimedia
 * rate-limits those requests (HTTP 429) on cache misses. For Commons images
 * the browser instead loads the Commons thumbnail directly from Wikimedia's
 * CDN: each width Next asks for is mapped to the nearest standard thumbnail
 * step at or above it (Wikimedia rejects other widths with HTTP 400), capped
 * at WIKIMEDIA_THUMB_WIDTH. Other images (Supabase Storage, local assets)
 * keep the default optimizer: `wikimediaLoaderFor` returns undefined for them.
 *
 * The cap: stored vehicle images are 1280px thumbnails (migration 021), so the
 * optimizer never had a wider source and the cap loses no detail. Wider steps
 * are multi-megabyte (a 3840px PNG thumbnail is about 3 MB) and are rarely
 * cached, so they are the most likely to be throttled.
 */
import type { ImageLoader } from "next/image";
import { WIKIMEDIA_THUMB_STEPS, WIKIMEDIA_THUMB_WIDTH, wikimediaThumbnailAt } from "./resolver";

/** Widest thumbnail the loader requests. A standard step. */
export const WIKIMEDIA_LOADER_MAX_WIDTH = WIKIMEDIA_THUMB_WIDTH;

/**
 * Smallest standard thumbnail step that is at least `width`, never above
 * `max` (itself expected to be a step). Non-finite or non-positive widths get
 * the smallest step.
 */
export function wikimediaThumbStep(width: number, max: number = WIKIMEDIA_LOADER_MAX_WIDTH): number {
  const steps = WIKIMEDIA_THUMB_STEPS.filter((s) => s <= max);
  const capped = steps.length > 0 ? steps : [WIKIMEDIA_THUMB_STEPS[0]];
  if (!Number.isFinite(width) || width <= 0) return capped[0];
  return capped.find((s) => s >= width) ?? capped[capped.length - 1];
}

/**
 * Loader for Commons originals and Commons thumbnails. Returns `src`
 * unchanged for anything else; use `wikimediaLoaderFor` so such sources
 * never get this loader.
 */
export const wikimediaLoader: ImageLoader = ({ src, width }) =>
  wikimediaThumbnailAt(src, wikimediaThumbStep(width)) ?? src;

/** `wikimediaLoader` when `src` is a Commons image it can size, else undefined (default optimizer). */
export function wikimediaLoaderFor(src: string | null | undefined): ImageLoader | undefined {
  if (typeof src !== "string") return undefined;
  return wikimediaThumbnailAt(src, WIKIMEDIA_LOADER_MAX_WIDTH) ? wikimediaLoader : undefined;
}
