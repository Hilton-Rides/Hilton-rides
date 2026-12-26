import { describe, expect, it } from "vitest";
import type { GallerySetItem } from "@/lib/images/types";
import {
  buildVehicleProductJsonLd,
  serializeJsonLd,
  type VehicleProductSource,
} from "./structured-data";

const BASE = "https://hilton-rides.test";

const image = (over: Partial<GallerySetItem>): GallerySetItem => ({
  id: "img",
  url: "https://upload.wikimedia.org/a.jpg",
  view: null,
  displayOrder: 0,
  isMain: false,
  attribution: null,
  ...over,
});

const vehicle = (over: Partial<VehicleProductSource> = {}): VehicleProductSource => ({
  brand: "Mercedes-Benz",
  model: "S-Class",
  year: 2024,
  description: "Flagship luxury saloon.",
  category: { id: "c1", name: "Luxury Sedans", slug: "luxury-sedans" },
  gallery: [
    image({ id: "2", url: "https://upload.wikimedia.org/side.jpg", displayOrder: 2 }),
    image({ id: "1", url: "https://upload.wikimedia.org/front.jpg", displayOrder: 1, isMain: true }),
    image({ id: "3", url: "/images/brand-placeholder.svg", displayOrder: 3 }),
  ],
  isSample: false,
  pricePerDay: 250000,
  availability: "available",
  ...over,
});

describe("buildVehicleProductJsonLd", () => {
  it("describes the vehicle from its record", () => {
    const ld = buildVehicleProductJsonLd(vehicle(), "/fleet/mercedes-s-class", BASE) as Record<
      string,
      unknown
    >;
    expect(ld["@context"]).toBe("https://schema.org");
    expect(ld["@type"]).toBe("Product");
    expect(ld.name).toBe("2024 Mercedes-Benz S-Class");
    expect(ld.brand).toEqual({ "@type": "Brand", name: "Mercedes-Benz" });
    expect(ld.model).toBe("S-Class");
    expect(ld.description).toBe("Flagship luxury saloon.");
    expect(ld.category).toBe("Luxury Sedans");
    expect(ld.url).toBe(`${BASE}/fleet/mercedes-s-class`);
    // Main image first, then display order; relative URLs made absolute.
    expect(ld.image).toEqual([
      "https://upload.wikimedia.org/front.jpg",
      "https://upload.wikimedia.org/side.jpg",
      `${BASE}/images/brand-placeholder.svg`,
    ]);
  });

  it("adds an NGN offer with availability for a live vehicle with a daily rate", () => {
    const ld = buildVehicleProductJsonLd(vehicle(), "/fleet/x", BASE) as Record<string, any>;
    expect(ld.offers).toMatchObject({
      "@type": "Offer",
      price: "250000.00",
      priceCurrency: "NGN",
      availability: "https://schema.org/InStock",
      url: `${BASE}/fleet/x`,
    });
  });

  it("maps the availability status", () => {
    const of = (availability: VehicleProductSource["availability"]) =>
      (buildVehicleProductJsonLd(vehicle({ availability }), "/fleet/x", BASE) as any).offers
        .availability;
    expect(of("booked")).toBe("https://schema.org/LimitedAvailability");
    expect(of("in_maintenance")).toBe("https://schema.org/OutOfStock");
    expect(of("unavailable")).toBe("https://schema.org/OutOfStock");
  });

  it("omits offers for sample vehicles and vehicles without a rate", () => {
    const sample = buildVehicleProductJsonLd(vehicle({ isSample: true }), "/fleet/x", BASE);
    const noRate = buildVehicleProductJsonLd(vehicle({ pricePerDay: null }), "/fleet/x", BASE);
    const zero = buildVehicleProductJsonLd(vehicle({ pricePerDay: 0 }), "/fleet/x", BASE);
    expect(sample).not.toHaveProperty("offers");
    expect(noRate).not.toHaveProperty("offers");
    expect(zero).not.toHaveProperty("offers");
  });

  it("omits empty optional fields", () => {
    const ld = buildVehicleProductJsonLd(
      vehicle({ description: " ", category: null, gallery: [] }),
      "/vehicles/id-1",
      BASE,
    );
    expect(ld).not.toHaveProperty("description");
    expect(ld).not.toHaveProperty("category");
    expect(ld).not.toHaveProperty("image");
  });
});

describe("serializeJsonLd", () => {
  it("escapes characters that could close the script element", () => {
    const data = { description: "</script><script>alert(1)</script> & more" };
    const json = serializeJsonLd(data);
    expect(json).not.toContain("<");
    expect(json).not.toContain(">");
    expect(json).not.toContain("&");
    expect(JSON.parse(json)).toEqual(data);
  });

  it("escapes line and paragraph separators", () => {
    const json = serializeJsonLd({ s: "a\u2028b\u2029c" });
    expect(json).toContain("\\u2028");
    expect(json).toContain("\\u2029");
    expect(JSON.parse(json)).toEqual({ s: "a\u2028b\u2029c" });
  });
});
