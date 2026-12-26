/**
 * Vehicle Image Utilities
 * Handles vehicle image URLs with fallbacks
 */

import type { Vehicle } from "@/types/database.types";

// Fallback images for different vehicle types
const FALLBACK_IMAGES: Record<string, string> = {
  luxury:
    "https://images.unsplash.com/photo-1563720360172-67b8f3dce741?w=800&h=600&fit=crop",
  sedan:
    "https://images.unsplash.com/photo-1549317661-bd32c8ce0db2?w=800&h=600&fit=crop",
  suv: "https://images.unsplash.com/photo-1519641471654-76ce0107ad1b?w=800&h=600&fit=crop",
  limousine:
    "https://images.unsplash.com/photo-1544829099-b9a0c07fad1a?w=800&h=600&fit=crop",
  sports:
    "https://images.unsplash.com/photo-1544636331-e26879cd4d9b?w=800&h=600&fit=crop",
  default:
    "https://images.unsplash.com/photo-1492144534655-ae79c964c9d7?w=800&h=600&fit=crop",
};

// Brand-specific fallback images
const BRAND_IMAGES: Record<string, string> = {
  "mercedes-benz":
    "https://images.unsplash.com/photo-1618843479313-40f8afb4b4d8?w=800&h=600&fit=crop",
  bmw: "https://images.unsplash.com/photo-1555215695-3004980ad54e?w=800&h=600&fit=crop",
  "range rover":
    "https://images.unsplash.com/photo-1606664515524-ed2f786a0bd6?w=800&h=600&fit=crop",
  audi: "https://images.unsplash.com/photo-1610768764270-790fbec18178?w=800&h=600&fit=crop",
  lexus:
    "https://images.unsplash.com/photo-1621135802920-133df287f89c?w=800&h=600&fit=crop",
  cadillac:
    "https://images.unsplash.com/photo-1583121274602-3e2820c69888?w=800&h=600&fit=crop",
  lincoln:
    "https://images.unsplash.com/photo-1552519507-da3b142c6e3d?w=800&h=600&fit=crop",
  genesis:
    "https://images.unsplash.com/photo-1617531653332-bd46c24f2068?w=800&h=600&fit=crop",
  jaguar:
    "https://images.unsplash.com/photo-1542362567-b07e54358753?w=800&h=600&fit=crop",
  porsche:
    "https://images.unsplash.com/photo-1503376780353-7e6692767b70?w=800&h=600&fit=crop",
  bentley:
    "https://images.unsplash.com/photo-1563720360172-67b8f3dce741?w=800&h=600&fit=crop",
  "rolls-royce":
    "https://images.unsplash.com/photo-1631295868223-63265b40d9e4?w=800&h=600&fit=crop",
};

/**
 * Get the primary image URL for a vehicle with fallback
 */
export function getVehicleImageUrl(
  vehicle: Vehicle,
  imageUrl?: string | null,
): string {
  // If image URL is provided, use it
  if (imageUrl) {
    return imageUrl;
  }

  // Try brand-specific image
  const brandKey = vehicle.brand.toLowerCase().replace(/\s+/g, "-");
  if (BRAND_IMAGES[brandKey]) {
    return BRAND_IMAGES[brandKey];
  }

  // Fall back to type-specific image
  if (FALLBACK_IMAGES[vehicle.type]) {
    return FALLBACK_IMAGES[vehicle.type];
  }

  // Final fallback
  return FALLBACK_IMAGES.default;
}

/**
 * Get multiple image URLs for a vehicle gallery
 */
export function getVehicleGalleryImages(
  vehicle: Vehicle,
  imageUrls?: string[],
): string[] {
  if (imageUrls && imageUrls.length > 0) {
    return imageUrls;
  }

  // Return a single fallback image
  return [getVehicleImageUrl(vehicle)];
}

/**
 * Check if an image URL is a placeholder/fallback
 */
export function isPlaceholderImage(url: string): boolean {
  return url.includes("unsplash.com") || url.includes("placeholder");
}
