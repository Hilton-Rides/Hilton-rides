import { existsSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { Metadata } from "next";
import type { GallerySetItem } from "@/lib/images/types";
import {
  DEFAULT_VEHICLE_OG_IMAGE,
  MAX_DESCRIPTION_LENGTH,
  STATIC_PAGE_SEO,
  absoluteUrl,
  buildVehicleMetadata,
  siteUrl,
  staticPageMetadata,
  truncateDescription,
  type StaticSeoPage,
  type VehicleSeoSource,
} from "./metadata";

const image = (over: Partial<GallerySetItem> = {}): GallerySetItem => ({
  id: "img-1",
  url: "https://upload.wikimedia.org/a.jpg",
  view: "front_exterior",
  displayOrder: 0,
  isMain: false,
  attribution: null,
  ...over,
});

const vehicle = (over: Partial<VehicleSeoSource> = {}): VehicleSeoSource => ({
  brand: "Toyota",
  model: "Land Cruiser",
  year: 2023,
  description: "A full-size SUV with seating for seven.",
  category: { id: "c1", name: "SUVs", slug: "suvs" },
  gallery: [image()],
  ...over,
});

const titleOf = (m: Metadata) => (m.title as { absolute: string }).absolute;
const ogImageUrl = (m: Metadata) =>
  ((m.openGraph?.images as Array<{ url: string }>) ?? [])[0]?.url;

describe("siteUrl / absoluteUrl", () => {
  it("strips trailing slashes and falls back to the default origin", () => {
    expect(siteUrl("https://example.com///")).toBe("https://example.com");
    expect(siteUrl("")).toBe("https://hilton-rides.com");
    expect(siteUrl(undefined)).toBe("https://hilton-rides.com");
  });

  it("joins paths and passes absolute URLs through", () => {
    expect(absoluteUrl("/", "https://x.test")).toBe("https://x.test");
    expect(absoluteUrl("/about", "https://x.test")).toBe("https://x.test/about");
    expect(absoluteUrl("https://cdn.test/a.jpg", "https://x.test")).toBe("https://cdn.test/a.jpg");
  });
});

describe("truncateDescription", () => {
  it("keeps short text and collapses whitespace", () => {
    expect(truncateDescription("  A   short\n text ")).toBe("A short text");
  });

  it("cuts long text to at most 160 characters on a word boundary", () => {
    const long = "word ".repeat(80);
    const out = truncateDescription(long);
    expect(out.length).toBeLessThanOrEqual(MAX_DESCRIPTION_LENGTH);
    expect(out.endsWith("word…")).toBe(true);
  });
});

describe("static page metadata", () => {
  const pages: StaticSeoPage[] = ["home", "fleet", "about", "services"];
  const all = pages.map((p) => staticPageMetadata(p));

  it("gives every page a unique title, description and canonical URL", () => {
    for (const key of ["title", "description", "canonical"] as const) {
      const values = all.map((m) =>
        key === "title" ? titleOf(m) : key === "canonical" ? m.alternates?.canonical : m.description,
      );
      expect(new Set(values).size).toBe(pages.length);
      values.forEach((v) => expect(v).toBeTruthy());
    }
  });

  it("uses the expected canonical paths", () => {
    expect(all.map((m) => m.alternates?.canonical)).toEqual(["/", "/vehicles", "/about", "/services"]);
  });

  it("sets Open Graph and Twitter tags matching the page", () => {
    for (const m of all) {
      const og = m.openGraph as Record<string, unknown>;
      expect(og.title).toBe(titleOf(m));
      expect(og.description).toBe(m.description);
      expect(og.url).toBe(m.alternates?.canonical);
      expect(og.type).toBe("website");
      expect(og.siteName).toBe("Hilton-Rides");
      expect(m.twitter).toMatchObject({ card: "summary_large_image", title: titleOf(m) });
      expect((m.description ?? "").length).toBeLessThanOrEqual(MAX_DESCRIPTION_LENGTH);
    }
  });

  it("references OG images that exist in public/", () => {
    for (const page of pages) {
      const file = path.join(process.cwd(), "public", STATIC_PAGE_SEO[page].image.url);
      expect(existsSync(file), file).toBe(true);
    }
    expect(existsSync(path.join(process.cwd(), "public", DEFAULT_VEHICLE_OG_IMAGE))).toBe(true);
  });
});

describe("buildVehicleMetadata", () => {
  it("uses the vehicle name, description and canonical path", () => {
    const m = buildVehicleMetadata(vehicle(), "/fleet/toyota-land-cruiser");
    expect(titleOf(m)).toBe("2023 Toyota Land Cruiser | Fleet | Hilton-Rides");
    expect(m.description).toBe("A full-size SUV with seating for seven.");
    expect(m.alternates?.canonical).toBe("/fleet/toyota-land-cruiser");
    expect((m.openGraph as { url: string }).url).toBe("/fleet/toyota-land-cruiser");
  });

  it("uses /vehicles/{id} as canonical for a vehicle without a slug", () => {
    const m = buildVehicleMetadata(vehicle(), "/vehicles/0b5c6a52-1f0e-4c3c-9a4e-5f0e7d2a9b11");
    expect(m.alternates?.canonical).toBe("/vehicles/0b5c6a52-1f0e-4c3c-9a4e-5f0e7d2a9b11");
  });

  it("uses the main gallery image as OG image", () => {
    const m = buildVehicleMetadata(
      vehicle({
        gallery: [
          image({ id: "a", url: "https://upload.wikimedia.org/first.jpg" }),
          image({ id: "b", url: "https://upload.wikimedia.org/main.jpg", isMain: true }),
        ],
      }),
      "/fleet/x",
    );
    expect(ogImageUrl(m)).toBe("https://upload.wikimedia.org/main.jpg");
    expect((m.twitter as { images: string[] }).images).toEqual([
      "https://upload.wikimedia.org/main.jpg",
    ]);
  });

  it("falls back to the default vehicle OG image without a gallery", () => {
    const m = buildVehicleMetadata(vehicle({ gallery: [] }), "/fleet/x");
    expect(ogImageUrl(m)).toBe(DEFAULT_VEHICLE_OG_IMAGE);
  });

  it("limits a long description to 160 characters", () => {
    const m = buildVehicleMetadata(vehicle({ description: "Spacious cabin. ".repeat(30) }), "/fleet/x");
    expect((m.description ?? "").length).toBeLessThanOrEqual(MAX_DESCRIPTION_LENGTH);
  });

  it("builds a fallback description from vehicle data when none is stored", () => {
    const m = buildVehicleMetadata(vehicle({ description: "  " }), "/fleet/x");
    expect(m.description).toContain("2023 Toyota Land Cruiser (SUVs)");
  });

  it("gives different vehicles different titles and descriptions", () => {
    const a = buildVehicleMetadata(vehicle({ description: null }), "/fleet/a");
    const b = buildVehicleMetadata(
      vehicle({ brand: "Lexus", model: "LX 600", description: null }),
      "/fleet/b",
    );
    expect(titleOf(a)).not.toBe(titleOf(b));
    expect(a.description).not.toBe(b.description);
  });
});
