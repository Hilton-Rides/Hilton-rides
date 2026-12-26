/** Image pipeline types (pure; no I/O). Requirements 11, 12. */

export const IMAGE_VIEWS = [
  "front_exterior",
  "rear_exterior",
  "side_profile",
  "interior_dashboard",
  "passenger_cabin",
  "other",
] as const;
export type ImageView = (typeof IMAGE_VIEWS)[number];

export interface ImageAttribution {
  author: string;
  licence: string;
  licenceUrl: string;
  sourceUrl: string;
}

/** A validated, render-safe image URL. */
export interface ResolvedImage {
  url: string;
}

/** A vehicle_images row as the pure core sees it. */
export interface VehicleImageRow {
  id: string;
  /** Storage path or absolute URL as stored in vehicle_images.image_url. */
  imageUrl: string | null;
  displayOrder: number;
  isPrimary: boolean;
  imageView?: ImageView | null;
  attribution?: ImageAttribution | null;
}

export interface GallerySetItem {
  id: string;
  url: string;
  view: ImageView | null;
  displayOrder: number;
  isMain: boolean;
  attribution: ImageAttribution | null;
}
