/** Gallery_Set construction and alt text (Requirements 11.8, 12.3). Pure. */
import { resolveImageRef, type ResolverOptions } from "./resolver";
import type { GallerySetItem, ImageView, VehicleImageRow } from "./types";

/** One main image plus four additional images. */
export const GALLERY_MAX = 5;

export interface GalleryOptions extends ResolverOptions {
  /** Called for each row excluded because its reference is invalid (Req 11.3 logging hook). */
  onInvalid?: (row: VehicleImageRow) => void;
}

const byOrderThenId = (a: GallerySetItem, b: GallerySetItem) =>
  a.displayOrder - b.displayOrder || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

/**
 * Resolve, drop invalid, order, dedupe by resolved URL, cap at 5.
 * The main image is the first valid primary row, else the lowest display order;
 * the remainder follow in non-decreasing display order.
 */
export function buildGallerySet(
  images: readonly VehicleImageRow[],
  options?: GalleryOptions,
): GallerySetItem[] {
  const valid: GallerySetItem[] = [];
  for (const row of images) {
    const resolved = resolveImageRef(row.imageUrl, options);
    if (!resolved) {
      options?.onInvalid?.(row);
      continue;
    }
    valid.push({
      id: row.id,
      url: resolved.url,
      view: row.imageView ?? null,
      displayOrder: row.displayOrder,
      isMain: false,
      attribution: row.attribution ?? null,
    });
  }
  valid.sort(byOrderThenId);

  const primaryIds = new Set(images.filter((r) => r.isPrimary).map((r) => r.id));
  const main = valid.find((i) => primaryIds.has(i.id)) ?? valid[0];
  if (!main) return [];

  const ordered = [main, ...valid.filter((i) => i !== main)];
  const seen = new Set<string>();
  const out: GallerySetItem[] = [];
  for (const item of ordered) {
    if (seen.has(item.url)) continue;
    seen.add(item.url);
    out.push(item);
    if (out.length === GALLERY_MAX) break;
  }
  out[0] = { ...out[0], isMain: true };
  return out;
}

/** e.g. "2024 Mercedes-Benz S-Class — front exterior". */
export function imageAlt(
  vehicle: { brand: string; model: string; year: number },
  view?: ImageView | null,
): string {
  const base = `${vehicle.year} ${vehicle.brand} ${vehicle.model}`;
  if (!view || view === "other") return base;
  return `${base} — ${view.replace(/_/g, " ")}`;
}
