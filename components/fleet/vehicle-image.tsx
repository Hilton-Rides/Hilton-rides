"use client";

/**
 * `next/image` with the image loader chosen by host. Commons images on
 * upload.wikimedia.org load standard-width thumbnails straight from
 * Wikimedia's CDN (`wikimediaLoader`); every other source, including
 * Supabase Storage and local assets, goes through the default Next optimizer.
 * Used by the vehicle card, hero, gallery and full-screen viewer.
 */
import Image, { type ImageProps } from "next/image";
import { wikimediaLoaderFor } from "@/lib/images/wikimedia-loader";

export function VehicleImage({ alt, src, loader, unoptimized, ...rest }: ImageProps) {
  const chosen =
    loader ?? (unoptimized || typeof src !== "string" ? undefined : wikimediaLoaderFor(src));
  return <Image alt={alt} src={src} loader={chosen} unoptimized={unoptimized} {...rest} />;
}
