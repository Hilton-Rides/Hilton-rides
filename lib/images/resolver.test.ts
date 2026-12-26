/**
 * Image_Resolver: Wikimedia Commons originals are served as standard-width
 * thumbnails (task 14.6, image regression). Wikimedia rate-limits server-side
 * requests for original files, so next/image could not load them.
 * Validates: Requirements 11.1, 11.2, 11.3
 */
import { describe, expect, it } from "vitest";
import { SAMPLE_VEHICLES } from "@/lib/catalogue/sample-data";
import { buildGallerySet } from "./gallery-set";
import {
  WIKIMEDIA_THUMB_STEPS,
  WIKIMEDIA_THUMB_WIDTH,
  resolveImageRef,
  wikimediaThumbnailUrl,
} from "./resolver";

const SUPABASE = "https://abc.supabase.co";
const opts = { supabaseUrl: SUPABASE };
const C = "https://upload.wikimedia.org/wikipedia/commons";
const resolve = (ref: string) => resolveImageRef(ref, opts)?.url ?? null;

describe("Wikimedia Commons originals resolve to the 1280px thumbnail", () => {
  it.each([
    // [original, expected]
    [`${C}/6/6b/2022_Lexus_ES_1.jpg`, `${C}/thumb/6/6b/2022_Lexus_ES_1.jpg/1280px-2022_Lexus_ES_1.jpg`],
    [`${C}/a/ab/Car.JPEG`, `${C}/thumb/a/ab/Car.JPEG/1280px-Car.JPEG`],
    [`${C}/3/3b/Rear_view.png`, `${C}/thumb/3/3b/Rear_view.png/1280px-Rear_view.png`],
    [`${C}/3/3a/Anim.gif`, `${C}/thumb/3/3a/Anim.gif/1280px-Anim.gif`],
    [`${C}/7/72/Photo.webp`, `${C}/thumb/7/72/Photo.webp/1280px-Photo.webp`],
    // SVG thumbnails are rasterised PNGs.
    [`${C}/8/84/Example.svg`, `${C}/thumb/8/84/Example.svg/1280px-Example.svg.png`],
    // TIFF thumbnails name the page and are JPEGs.
    [`${C}/a/a7/Scan.tif`, `${C}/thumb/a/a7/Scan.tif/lossy-page1-1280px-Scan.tif.jpg`],
    [`${C}/a/a7/Scan.TIFF`, `${C}/thumb/a/a7/Scan.TIFF/lossy-page1-1280px-Scan.TIFF.jpg`],
  ])("%s", (original, expected) => {
    expect(resolve(original)).toBe(expected);
    expect(wikimediaThumbnailUrl(original)).toBe(expected);
  });

  it("keeps the file segment's percent-encoding verbatim in both places", () => {
    const f = "%22CEM%22_%2840710503195%29.jpg";
    expect(resolve(`${C}/1/16/${f}`)).toBe(`${C}/thumb/1/16/${f}/1280px-${f}`);
    const g = "Moscow%2C_Toyota_Land_Cruiser_black%2C_Aug_2026_02.jpg";
    expect(resolve(`${C}/6/6e/${g}`)).toBe(`${C}/thumb/6/6e/${g}/1280px-${g}`);
  });

  it("percent-encodes characters that are not URL-safe (spaces, non-ASCII)", () => {
    expect(resolve(`${C}/a/ab/My car é.jpg`)).toBe(
      `${C}/thumb/a/ab/My%20car%20%C3%A9.jpg/1280px-My%20car%20%C3%A9.jpg`,
    );
  });

  it("drops query strings and fragments (e.g. utm_* from the Commons API)", () => {
    expect(resolve(`${C}/6/6b/2022_Lexus_ES_1.jpg?utm_source=commons.wikimedia.org#x`)).toBe(
      `${C}/thumb/6/6b/2022_Lexus_ES_1.jpg/1280px-2022_Lexus_ES_1.jpg`,
    );
  });

  it("uses a Wikimedia standard thumbnail width", () => {
    expect(WIKIMEDIA_THUMB_STEPS).toContain(WIKIMEDIA_THUMB_WIDTH);
    expect(WIKIMEDIA_THUMB_WIDTH).toBe(1280);
    expect(wikimediaThumbnailUrl(`${C}/6/6b/A.jpg`, 960)).toBe(`${C}/thumb/6/6b/A.jpg/960px-A.jpg`);
  });
});

describe("URLs that are left unchanged", () => {
  it.each([
    // Already thumbnails (standard and non-standard widths, thumb.wikimedia.org-style paths).
    `${C}/thumb/6/6b/2022_Lexus_ES_1.jpg/1280px-2022_Lexus_ES_1.jpg`,
    `${C}/thumb/6/6b/2022_Lexus_ES_1.jpg/1200px-2022_Lexus_ES_1.jpg`,
    `${C}/thumb/8/84/Example.svg/1280px-Example.svg.png`,
    // Formats that are not vehicle photos.
    `${C}/8/87/Car_parking_windows.pdf`,
    `${C}/1/1a/Brochure.djvu`,
    `${C}/c/c0/Drive.webm`,
    `${C}/c/c0/Engine.ogg`,
    `${C}/c/c0/NoExtension`,
    // Not a Commons original path: other wikis, archived versions, bad hash dirs.
    "https://upload.wikimedia.org/wikipedia/en/a/ab/Local.jpg",
    `${C}/archive/a/ab/20200101000000!Old.jpg`,
    `${C}/a/bc/Mismatched_hash_dir.jpg`,
    `${C}/A/AB/Uppercase_hash.jpg`,
    // Supabase Storage.
    `${SUPABASE}/storage/v1/object/public/vehicle-images/vehicles/x.jpg`,
  ])("%s", (url) => {
    expect(resolve(url)).toBe(new URL(url).href);
    expect(wikimediaThumbnailUrl(url)).toBeNull();
  });

  it("storage paths still map to the vehicle-images bucket", () => {
    expect(resolve("vehicles/abc/front.jpg")).toBe(
      `${SUPABASE}/storage/v1/object/public/vehicle-images/vehicles/abc/front.jpg`,
    );
  });

  it("the allow-list is unchanged: look-alike hosts and non-HTTPS Wikimedia URLs are rejected", () => {
    for (const bad of [
      "http://upload.wikimedia.org/wikipedia/commons/6/6b/A.jpg",
      "https://upload.wikimedia.org.evil.com/wikipedia/commons/6/6b/A.jpg",
      "https://evil.com/upload.wikimedia.org/wikipedia/commons/6/6b/A.jpg",
      "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/6b/A.jpg/1280px-A.jpg",
      "https://user@upload.wikimedia.org/wikipedia/commons/6/6b/A.jpg",
      "https://upload.wikimedia.org:8443/wikipedia/commons/6/6b/A.jpg",
    ]) {
      expect(resolve(bad), bad).toBeNull();
      expect(wikimediaThumbnailUrl(bad), bad).toBeNull();
    }
    expect(wikimediaThumbnailUrl("not a url")).toBeNull();
  });
});

describe("idempotence", () => {
  const inputs = [
    `${C}/6/6b/2022_Lexus_ES_1.jpg`,
    `${C}/8/84/Example.svg`,
    `${C}/a/a7/Scan.tif`,
    `${C}/a/ab/My car é.jpg?x=1`,
    `${C}/8/87/Car_parking_windows.pdf`,
    `${C}/thumb/6/6b/2022_Lexus_ES_1.jpg/1280px-2022_Lexus_ES_1.jpg`,
    `${SUPABASE}/storage/v1/object/public/vehicle-images/a.jpg`,
    "vehicles/abc/front.jpg",
    ...SAMPLE_VEHICLES.flatMap((v) => v.images.map((i) => i.url)),
  ];

  it.each(inputs)("resolving the resolved URL again changes nothing: %s", (input) => {
    const once = resolve(input);
    expect(once).not.toBeNull();
    expect(resolve(once!)).toBe(once);
  });
});

describe("sample catalogue (lib/catalogue/sample-data.ts)", () => {
  const images = SAMPLE_VEHICLES.flatMap((v) => v.images);

  it("stores only 1280px Commons thumbnails, which the resolver leaves as they are", () => {
    expect(images.length).toBeGreaterThan(0);
    for (const img of images) {
      expect(img.url, img.url).toMatch(
        /^https:\/\/upload\.wikimedia\.org\/wikipedia\/commons\/thumb\/[0-9a-f]\/[0-9a-f]{2}\/([^/]+)\/1280px-\1$/,
      );
      expect(resolve(img.url)).toBe(img.url);
    }
  });

  it("keeps attribution sourceUrl on the Commons file page, not the thumbnail", () => {
    for (const img of images) {
      expect(img.attribution.sourceUrl).toMatch(/^https:\/\/commons\.wikimedia\.org\/wiki\/File:/);
    }
  });

  it("buildGallerySet serves the thumbnail while the attribution still links to the file page", () => {
    const original = `${C}/9/92/2022_Mercedes-Benz_S350_L_AMG_Line_Premium_Diesel_Automatic_3.0_Front.jpg`;
    const attribution = {
      author: "Vauxford",
      licence: "CC BY-SA 4.0",
      licenceUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
      sourceUrl: "https://commons.wikimedia.org/wiki/File:2022_Mercedes-Benz_S350_L_AMG_Line_Premium_Diesel_Automatic_3.0_Front.jpg",
    };
    const [item] = buildGallerySet(
      [{ id: "1", imageUrl: original, displayOrder: 0, isPrimary: true, imageView: "front_exterior", attribution }],
      opts,
    );
    expect(item.url).toBe(wikimediaThumbnailUrl(original));
    expect(item.attribution).toEqual(attribution);
  });
});
