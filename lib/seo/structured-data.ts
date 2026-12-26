/**
 * Pure JSON-LD builders for the details page (Requirement 26.2) and a safe
 * serialiser for `<script type="application/ld+json">`.
 */
import type { ItemAvailability, Offer, Product, WithContext } from "schema-dts";
import type { AvailabilityStatus } from "@/lib/fleet/types";
import type { VehicleDetail } from "@/lib/fleet/server/vehicle-detail";
import { SITE_NAME, absoluteUrl, siteUrl, truncateDescription } from "./metadata";

export type VehicleProductSource = Pick<
  VehicleDetail,
  | "brand"
  | "model"
  | "year"
  | "description"
  | "category"
  | "gallery"
  | "isSample"
  | "pricePerDay"
  | "availability"
>;

const AVAILABILITY: Record<AvailabilityStatus, ItemAvailability> = {
  available: "https://schema.org/InStock",
  // Booked for the current window but bookable for other dates.
  booked: "https://schema.org/LimitedAvailability",
  in_maintenance: "https://schema.org/OutOfStock",
  unavailable: "https://schema.org/OutOfStock",
};

/**
 * `Product` structured data built only from the vehicle record. Live vehicles
 * with a daily rate get an `Offer` in NGN; samples ("rate on request") and
 * vehicles without a rate get none.
 */
export function buildVehicleProductJsonLd(
  vehicle: VehicleProductSource,
  path: string,
  base: string = siteUrl(),
): WithContext<Product> {
  const name = `${vehicle.year} ${vehicle.brand} ${vehicle.model}`;
  const url = absoluteUrl(path, base);
  const images = [...vehicle.gallery]
    .sort((a, b) => Number(b.isMain) - Number(a.isMain) || a.displayOrder - b.displayOrder)
    .map((item) => absoluteUrl(item.url, base));
  const description = vehicle.description?.trim();

  const product: WithContext<Product> = {
    "@context": "https://schema.org",
    "@type": "Product",
    name,
    brand: { "@type": "Brand", name: vehicle.brand },
    model: vehicle.model,
    url,
    ...(images.length > 0 ? { image: images } : {}),
    ...(description ? { description: truncateDescription(description, 500) } : {}),
    ...(vehicle.category ? { category: vehicle.category.name } : {}),
  };

  const rate = vehicle.pricePerDay;
  if (!vehicle.isSample && typeof rate === "number" && Number.isFinite(rate) && rate > 0) {
    const offer: Offer = {
      "@type": "Offer",
      price: rate.toFixed(2),
      priceCurrency: "NGN",
      availability: AVAILABILITY[vehicle.availability],
      url,
      seller: { "@type": "Organization", name: SITE_NAME },
    };
    product.offers = offer;
  }
  return product;
}

/**
 * JSON for embedding inside a `<script>` element. `<`, `>` and `&` are escaped
 * as Unicode escapes so a value such as `</script>` cannot close the element;
 * U+2028/U+2029 are escaped for older JavaScript parsers. The output is still
 * valid JSON that parses to the same value.
 */
export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}
