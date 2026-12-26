import { describe, expect, it } from "vitest";
import { formatNaira } from "@/lib/format/locale";
import {
  HERO_DESCRIPTION_MAX,
  buildHeroSlides,
  toHeroSlide,
  truncateDescription,
} from "./hero";
import type { VehicleListItem } from "./types";

function vehicle(overrides: Partial<VehicleListItem> = {}): VehicleListItem {
  return {
    id: "v-1",
    slug: "mercedes-benz-s-class-2024",
    brand: "Mercedes-Benz",
    model: "S-Class",
    year: 2024,
    status: "available",
    categoryName: "Luxury Sedan",
    categorySlug: "luxury-sedan",
    pricePerDay: 85000,
    isSample: false,
    isFeatured: true,
    popularityCount: 0,
    createdAt: "2024-01-01T00:00:00Z",
    fuelType: "petrol",
    transmission: "automatic",
    passengers: 4,
    luggageCapacity: 3,
    airConditioning: true,
    chauffeurAvailable: true,
    description: "Flagship executive saloon.",
    mainImage: { url: "https://upload.wikimedia.org/a.jpg" },
    availability: "available",
    ...overrides,
  };
}

describe("truncateDescription", () => {
  it("returns short text unchanged and null for empty input", () => {
    expect(truncateDescription("  A  short   line ")).toBe("A short line");
    expect(truncateDescription("   ")).toBeNull();
    expect(truncateDescription(null)).toBeNull();
  });

  it("caps long text at 160 characters on a word boundary with an ellipsis", () => {
    const long = "word ".repeat(60);
    const out = truncateDescription(long)!;
    expect(out.length).toBeLessThanOrEqual(HERO_DESCRIPTION_MAX);
    expect(out.endsWith("word…")).toBe(true);
  });
});

describe("toHeroSlide", () => {
  it("maps a live vehicle to a Book Now slide with a formatted daily rate", () => {
    const slide = toHeroSlide(vehicle())!;
    expect(slide.title).toBe("Mercedes-Benz S-Class");
    expect(slide.year).toBe(2024);
    expect(slide.categoryLabel).toBe("Luxury Sedan");
    expect(slide.priceLabel).toBe(formatNaira(85000));
    expect(slide.detailsHref).toBe("/fleet/mercedes-benz-s-class-2024");
    expect(slide.primaryCta).toEqual({ kind: "book", label: "Book Now", href: "/booking/v-1" });
    expect(slide.image).toEqual({
      src: "https://upload.wikimedia.org/a.jpg",
      alt: "2024 Mercedes-Benz S-Class",
    });
    expect(slide.specs.map((s) => [s.key, s.value])).toEqual([
      ["passengers", "4"],
      ["transmission", "Automatic"],
      ["fuel", "Petrol"],
    ]);
  });

  it("keeps Book Now for a live vehicle that is not currently available", () => {
    const slide = toHeroSlide(vehicle({ availability: "booked" }))!;
    expect(slide.primaryCta.kind).toBe("book");
  });

  it("shows Rate on request and an Enquire link identifying the vehicle for samples", () => {
    const slide = toHeroSlide(vehicle({ isSample: true, pricePerDay: null }))!;
    expect(slide.priceLabel).toBe("Rate on request");
    expect(slide.primaryCta).toEqual({
      kind: "enquire",
      label: "Enquire",
      href: "/contact?vehicle=mercedes-benz-s-class-2024",
    });
  });

  it("omits empty specs and falls back to the legacy URL without a slug", () => {
    const slide = toHeroSlide(
      vehicle({ slug: "v-1", fuelType: null, categoryName: null, description: null }),
    )!;
    expect(slide.detailsHref).toBe("/vehicles/v-1");
    expect(slide.categoryLabel).toBeNull();
    expect(slide.description).toBeNull();
    expect(slide.specs.map((s) => s.key)).toEqual(["passengers", "transmission"]);
  });

  it("returns null without a valid main image", () => {
    expect(toHeroSlide(vehicle({ mainImage: null }))).toBeNull();
  });
});

describe("buildHeroSlides", () => {
  it("returns no slides when no featured vehicle has a valid image", () => {
    expect(
      buildHeroSlides([
        vehicle({ id: "a", isFeatured: false }),
        vehicle({ id: "b", mainImage: null }),
      ]),
    ).toEqual([]);
  });

  it("keeps at most six featured vehicles with images", () => {
    const list = Array.from({ length: 8 }, (_, i) => vehicle({ id: `v-${i}`, slug: `s-${i}` }));
    const slides = buildHeroSlides(list);
    expect(slides).toHaveLength(6);
    expect(new Set(slides.map((s) => s.id)).size).toBe(6);
  });
});
