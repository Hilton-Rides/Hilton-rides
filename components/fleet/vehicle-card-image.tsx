"use client";

/**
 * Vehicle_Card image island (Requirements 11.5, 11.6, 14.1).
 *
 * Fills the card's reserved 16:10 box. With no valid image (`src` null) it
 * renders the Brand_Placeholder straight away; when the photograph fails to
 * load in the browser it swaps to the Brand_Placeholder inside the same box,
 * so the layout never shifts. The alt text always names the vehicle.
 */
import { useState } from "react";
import { VehicleImage as Image } from "./vehicle-image";

/** Brand_Placeholder asset (public/images/brand-placeholder.svg). */
export const BRAND_PLACEHOLDER_SRC = "/images/brand-placeholder.svg";

export interface VehicleCardImageProps {
  src: string | null;
  alt: string;
  sizes: string;
  /** Preload the image (first row of an above-the-fold grid only). */
  priority?: boolean;
}

export function VehicleCardImage({ src, alt, sizes, priority = false }: VehicleCardImageProps) {
  const [failed, setFailed] = useState(false);
  const placeholder = failed || !src;
  return (
    <Image
      src={placeholder ? BRAND_PLACEHOLDER_SRC : src}
      alt={alt}
      fill
      sizes={sizes}
      {...(priority ? { priority: true } : { loading: "lazy" as const })}
      // The SVG placeholder is served as-is rather than through the optimiser.
      unoptimized={placeholder}
      onError={placeholder ? undefined : () => setFailed(true)}
      data-fallback={placeholder ? "true" : undefined}
      className="object-cover transition-transform duration-(--dur) ease-(--ease) motion-safe:group-hover:scale-105"
    />
  );
}
