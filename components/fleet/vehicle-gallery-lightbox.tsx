"use client";

/**
 * Full-screen viewer for the Vehicle_Gallery (Requirements 12.8, 24.3).
 *
 * Loaded lazily by `VehicleGallery` through `next/dynamic` the first time the
 * visitor opens it, so neither this module, `yet-another-react-lightbox` nor
 * its stylesheet is part of the details page's initial bundle.
 *
 * The library supplies keyboard navigation (ArrowLeft/ArrowRight), swipe and
 * pull-down gestures, Escape to close, `role="dialog"` with `aria-modal`, and
 * inert/aria-hidden on the rest of the page while open. Slides render through
 * `VehicleImage` (next/image) so the viewer gets responsive sizes: standard
 * Wikimedia thumbnails for Commons images, optimised AVIF/WebP for the rest,
 * never the original (often multi-megabyte) files. Colours come from tokens.
 */
import Lightbox, { type RenderSlideProps, type SlotStyles } from "yet-another-react-lightbox";
import "yet-another-react-lightbox/styles.css";
import { BRAND_PLACEHOLDER_SRC } from "./vehicle-card-image";
import { VehicleImage as Image } from "./vehicle-image";

export interface LightboxSlide {
  src: string;
  alt: string;
}

export interface VehicleGalleryLightboxProps {
  open: boolean;
  index: number;
  slides: LightboxSlide[];
  /** Called once the close animation has finished. */
  onClose: () => void;
  /** Called whenever a slide becomes the current one. */
  onView: (index: number) => void;
  /** Called with the slide index when a slide image fails to load. */
  onSlideError: (index: number) => void;
}

const STYLES: SlotStyles = {
  root: {
    "--yarl__color_backdrop": "var(--surface-inverse)",
    "--yarl__color_button": "var(--text-on-inverse-muted)",
    "--yarl__color_button_active": "var(--text-on-inverse)",
    "--yarl__color_button_disabled": "var(--text-on-inverse-muted)",
  },
};

const LABELS = {
  Lightbox: "Full-screen photo viewer",
  Carousel: "carousel",
  "Photo gallery": "Vehicle photos",
  Previous: "Previous photo",
  Next: "Next photo",
  Close: "Close full-screen viewer",
};

const noButton = () => null;

export default function VehicleGalleryLightbox({
  open,
  index,
  slides,
  onClose,
  onView,
  onSlideError,
}: VehicleGalleryLightboxProps) {
  const single = slides.length <= 1;

  function renderSlide({ slide, rect }: RenderSlideProps) {
    if (!("src" in slide)) return undefined;
    const i = slides.findIndex((s) => s.src === slide.src);
    const placeholder = slide.src === BRAND_PLACEHOLDER_SRC;
    return (
      <div className="relative" style={{ width: rect.width, height: rect.height }}>
        <Image
          src={slide.src}
          alt={slide.alt ?? ""}
          fill
          sizes="100vw"
          draggable={false}
          unoptimized={placeholder}
          onError={placeholder || i < 0 ? undefined : () => onSlideError(i)}
          className="object-contain"
        />
      </div>
    );
  }

  return (
    <Lightbox
      open={open}
      close={onClose}
      index={index}
      slides={slides}
      labels={LABELS}
      styles={STYLES}
      carousel={{ finite: single }}
      controller={{ closeOnBackdropClick: true, closeOnPullDown: true }}
      on={{ view: ({ index: current }) => onView(current) }}
      render={{
        slide: renderSlide,
        ...(single ? { buttonPrev: noButton, buttonNext: noButton } : {}),
      }}
    />
  );
}
