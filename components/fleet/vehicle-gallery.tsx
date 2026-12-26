"use client";

/**
 * Vehicle_Gallery island (Requirements 12.5-12.9, 11.6, 24.3).
 *
 * Receives the serialisable Gallery_Set built on the server and renders:
 * - a main image viewer (first image `priority`) that opens the full-screen
 *   viewer when activated;
 * - one thumbnail button per Gallery_Set image; the selected one carries
 *   `aria-current="true"`. Below 768 px the thumbnails form a horizontally
 *   scrollable row; from 768 px they sit in a five-column grid;
 * - an attribution footer (author, linked licence, source link) for the image
 *   being viewed.
 *
 * The full-screen viewer is code-split with `next/dynamic` and only mounted
 * after the first open, so it is absent from the initial bundle and from the
 * server HTML. Render uses no browser APIs, so SSR and the first client render
 * match. A photo that fails to load is swapped for the Brand_Placeholder inside
 * the same reserved 16:10 box.
 */
import { useCallback, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { Maximize2 } from "lucide-react";
import { imageAlt } from "@/lib/images/gallery-set";
import type { GallerySetItem } from "@/lib/images/types";
import { BRAND_PLACEHOLDER_SRC } from "./vehicle-card-image";
import type { LightboxSlide } from "./vehicle-gallery-lightbox";
import { VehicleImage as Image } from "./vehicle-image";

const loadLightbox = () => import("./vehicle-gallery-lightbox");
const VehicleGalleryLightbox = dynamic(loadLightbox, { ssr: false });

export const MAIN_IMAGE_SIZES = "(min-width: 1280px) 600px, (min-width: 1024px) 50vw, 100vw";
export const THUMB_SIZES = "(min-width: 1280px) 120px, (min-width: 768px) 20vw, 96px";

export interface VehicleGalleryProps {
  vehicle: { brand: string; model: string; year: number };
  /** Gallery_Set from `getVehicleDetail` (main image first, at most five). */
  images: GallerySetItem[];
}

const focusRing =
  "focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring";

export function VehicleGallery({ vehicle, images }: VehicleGalleryProps) {
  const [selected, setSelected] = useState(0);
  const [open, setOpen] = useState(false);
  const [requested, setRequested] = useState(false);
  const [failed, setFailed] = useState<ReadonlySet<string>>(() => new Set());
  const triggerRef = useRef<HTMLButtonElement>(null);

  const markFailed = useCallback((id: string) => {
    setFailed((prev) => (prev.has(id) ? prev : new Set(prev).add(id)));
  }, []);

  const count = images.length;
  const index = Math.min(selected, Math.max(count - 1, 0));
  const current: GallerySetItem | undefined = images[index];
  const srcOf = (item: GallerySetItem) => (failed.has(item.id) ? BRAND_PLACEHOLDER_SRC : item.url);

  const openViewer = () => {
    setRequested(true);
    setOpen(true);
  };

  const closeViewer = useCallback(() => {
    setOpen(false);
    triggerRef.current?.focus();
  }, []);

  // Stable identity: the viewer re-syncs its state whenever `slides` changes.
  const { brand, model, year } = vehicle;
  const slides = useMemo<LightboxSlide[]>(
    () =>
      images.map((item) => ({
        src: failed.has(item.id) ? BRAND_PLACEHOLDER_SRC : item.url,
        alt: imageAlt({ brand, model, year }, item.view),
      })),
    [images, failed, brand, model, year],
  );

  return (
    <div className="min-w-0 space-y-3" data-testid="detail-gallery">
      <div className="relative aspect-16/10 w-full overflow-hidden rounded-xl bg-surface-muted">
        {current ? (
          <button
            ref={triggerRef}
            type="button"
            onClick={openViewer}
            onPointerEnter={() => void loadLightbox()}
            onFocus={() => void loadLightbox()}
            aria-haspopup="dialog"
            className={`group absolute inset-0 block h-full w-full cursor-zoom-in rounded-xl ${focusRing}`}
            data-testid="gallery-main"
          >
            <GalleryImage
              key={current.id}
              src={srcOf(current)}
              alt={imageAlt(vehicle, current.view)}
              sizes={MAIN_IMAGE_SIZES}
              priority={index === 0}
              onError={() => markFailed(current.id)}
              zoom
            />
            <span className="sr-only">
              {`, photo ${index + 1} of ${count}. Open full-screen viewer`}
            </span>
            <span
              aria-hidden="true"
              className="absolute right-3 bottom-3 inline-flex h-11 w-11 items-center justify-center rounded-full bg-surface-inverse/70 text-text-on-inverse"
            >
              <Maximize2 className="h-5 w-5" />
            </span>
          </button>
        ) : (
          <GalleryImage src={null} alt={imageAlt(vehicle)} sizes={MAIN_IMAGE_SIZES} priority />
        )}
      </div>

      {count > 1 && (
        <ul
          aria-label="Vehicle photos"
          className="-mx-1 flex snap-x snap-mandatory gap-3 overflow-x-auto overscroll-x-contain px-1 pb-1 md:mx-0 md:grid md:grid-cols-5 md:overflow-visible md:px-0 md:pb-0"
          data-testid="gallery-thumbnails"
        >
          {images.map((item, i) => {
            const isSelected = i === index;
            return (
              <li key={item.id} className="w-24 shrink-0 snap-start md:w-auto">
                <button
                  type="button"
                  onClick={() => setSelected(i)}
                  aria-current={isSelected ? "true" : undefined}
                  aria-label={`Show photo ${i + 1} of ${count}: ${imageAlt(vehicle, item.view)}`}
                  className={[
                    "relative block aspect-16/10 min-h-11 w-full min-w-11 overflow-hidden rounded-lg border-2 bg-surface-muted transition-colors duration-(--dur-fast) ease-(--ease)",
                    isSelected ? "border-accent-gold" : "border-transparent hover:border-border",
                    focusRing,
                  ].join(" ")}
                >
                  <GalleryImage
                    src={srcOf(item)}
                    alt=""
                    sizes={THUMB_SIZES}
                    onError={() => markFailed(item.id)}
                  />
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {current?.attribution && (
        <p className="text-xs text-text-muted" data-testid="gallery-attribution">
          <span className="font-semibold">Photo: </span>
          {current.attribution.author}
          {" · "}
          <a
            href={current.attribution.licenceUrl}
            rel="license noopener noreferrer"
            className="underline hover:text-text-primary"
          >
            {current.attribution.licence}
          </a>
          {" · "}
          <a
            href={current.attribution.sourceUrl}
            rel="noopener noreferrer"
            className="underline hover:text-text-primary"
          >
            Source<span className="sr-only"> of this photo</span>
          </a>
        </p>
      )}

      {requested && (
        <VehicleGalleryLightbox
          open={open}
          index={index}
          slides={slides}
          onClose={closeViewer}
          onView={setSelected}
          onSlideError={(i) => {
            const item = images[i];
            if (item) markFailed(item.id);
          }}
        />
      )}
    </div>
  );
}

interface GalleryImageProps {
  src: string | null;
  alt: string;
  sizes: string;
  priority?: boolean;
  onError?: () => void;
  /** Subtle hover zoom (main viewer only). */
  zoom?: boolean;
}

/** Fills the reserved box; the Brand_Placeholder stands in for a missing or failed photo. */
function GalleryImage({ src, alt, sizes, priority = false, onError, zoom = false }: GalleryImageProps) {
  const placeholder = !src || src === BRAND_PLACEHOLDER_SRC;
  return (
    <Image
      src={placeholder ? BRAND_PLACEHOLDER_SRC : src}
      alt={alt}
      fill
      sizes={sizes}
      {...(priority ? { priority: true } : { loading: "lazy" as const })}
      unoptimized={placeholder}
      onError={placeholder ? undefined : onError}
      data-fallback={placeholder ? "true" : undefined}
      className={
        zoom
          ? "object-cover transition-transform duration-(--dur) ease-(--ease) motion-safe:group-hover:scale-105"
          : "object-cover"
      }
    />
  );
}
