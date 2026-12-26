import { describe, expect, it } from "vitest";
import { WIKIMEDIA_THUMB_STEPS, wikimediaThumbnailAt, wikimediaThumbnailUrl } from "./resolver";
import {
  WIKIMEDIA_LOADER_MAX_WIDTH,
  wikimediaLoader,
  wikimediaLoaderFor,
  wikimediaThumbStep,
} from "./wikimedia-loader";

const BASE = "https://upload.wikimedia.org/wikipedia/commons";
const JPG_ORIGINAL = `${BASE}/6/6b/2022_Lexus_ES_1.jpg`;
const JPG_THUMB_1280 = `${BASE}/thumb/6/6b/2022_Lexus_ES_1.jpg/1280px-2022_Lexus_ES_1.jpg`;
const PNG_FILE = "2021_Toyota_Land_Cruiser_300_%28Russia%29_rear_view.png";
const SVG_THUMB = `${BASE}/thumb/a/ab/Logo.svg/1280px-Logo.svg.png`;
const TIFF_THUMB = `${BASE}/thumb/c/cd/Car.tiff/lossy-page1-1280px-Car.tiff.jpg`;
const SUPABASE = "https://abc.supabase.co/storage/v1/object/public/vehicle-images/v1/front.jpg";

const load = (src: string, width: number) => wikimediaLoader({ src, width, quality: 75 });

describe("wikimediaThumbStep", () => {
  it("maps a width to the smallest standard step at or above it", () => {
    expect(wikimediaThumbStep(16)).toBe(20);
    expect(wikimediaThumbStep(20)).toBe(20);
    expect(wikimediaThumbStep(21)).toBe(40);
    expect(wikimediaThumbStep(96)).toBe(120);
    expect(wikimediaThumbStep(256)).toBe(330);
    expect(wikimediaThumbStep(384)).toBe(500);
    expect(wikimediaThumbStep(640)).toBe(960);
    expect(wikimediaThumbStep(1080)).toBe(1280);
    expect(wikimediaThumbStep(1200)).toBe(1280);
  });

  it("caps at the 1280px step used for stored images", () => {
    expect(WIKIMEDIA_LOADER_MAX_WIDTH).toBe(1280);
    expect(wikimediaThumbStep(1281)).toBe(1280);
    expect(wikimediaThumbStep(1920)).toBe(1280);
    expect(wikimediaThumbStep(3840)).toBe(1280);
  });

  it("goes up to 3840 when the cap allows it", () => {
    expect(wikimediaThumbStep(1281, 3840)).toBe(1920);
    expect(wikimediaThumbStep(2048, 3840)).toBe(3840);
    expect(wikimediaThumbStep(5000, 3840)).toBe(3840);
  });

  it("gives the smallest step for non-positive or non-finite widths", () => {
    expect(wikimediaThumbStep(0)).toBe(20);
    expect(wikimediaThumbStep(-5)).toBe(20);
    expect(wikimediaThumbStep(Number.NaN)).toBe(20);
  });

  it("returns a standard step for every width from 1 to 3840", () => {
    for (let w = 1; w <= 3840; w++) {
      const step = wikimediaThumbStep(w, 3840);
      expect(WIKIMEDIA_THUMB_STEPS).toContain(step);
      expect(step).toBeGreaterThanOrEqual(w);
      const smaller = WIKIMEDIA_THUMB_STEPS.filter((s) => s < step);
      expect(smaller.every((s) => s < w)).toBe(true);
    }
  });
});

describe("wikimediaLoader", () => {
  it("resizes a resolver thumbnail to the mapped step", () => {
    expect(load(JPG_THUMB_1280, 384)).toBe(
      `${BASE}/thumb/6/6b/2022_Lexus_ES_1.jpg/500px-2022_Lexus_ES_1.jpg`,
    );
    expect(load(JPG_THUMB_1280, 3840)).toBe(JPG_THUMB_1280);
  });

  it("turns an original into a thumbnail and matches the resolver's rewrite", () => {
    expect(load(JPG_ORIGINAL, 1200)).toBe(JPG_THUMB_1280);
    expect(load(JPG_ORIGINAL, 1200)).toBe(wikimediaThumbnailUrl(JPG_ORIGINAL));
  });

  it("keeps the percent-encoded file name", () => {
    expect(load(`${BASE}/thumb/3/3b/${PNG_FILE}/1280px-${PNG_FILE}`, 250)).toBe(
      `${BASE}/thumb/3/3b/${PNG_FILE}/250px-${PNG_FILE}`,
    );
  });

  it("keeps the SVG→PNG and TIFF→lossy-page1 JPEG naming", () => {
    expect(load(SVG_THUMB, 640)).toBe(`${BASE}/thumb/a/ab/Logo.svg/960px-Logo.svg.png`);
    expect(load(`${BASE}/a/ab/Logo.svg`, 640)).toBe(`${BASE}/thumb/a/ab/Logo.svg/960px-Logo.svg.png`);
    expect(load(TIFF_THUMB, 96)).toBe(`${BASE}/thumb/c/cd/Car.tiff/lossy-page1-120px-Car.tiff.jpg`);
  });

  it("produces a standard-width URL for every width Next can request", () => {
    for (const width of [16, 32, 48, 64, 96, 128, 256, 384, 640, 750, 828, 1080, 1200, 1920, 2048, 3840]) {
      const m = /\/(\d+)px-2022_Lexus_ES_1\.jpg$/.exec(load(JPG_THUMB_1280, width));
      expect(m).not.toBeNull();
      expect(WIKIMEDIA_THUMB_STEPS).toContain(Number(m![1]));
    }
  });
});

describe("wikimediaThumbnailAt", () => {
  it("rejects thumbnails it did not produce, other hosts and unsupported formats", () => {
    expect(wikimediaThumbnailAt(`${BASE}/thumb/6/6b/A.jpg/page2-1280px-A.jpg`, 500)).toBeNull();
    expect(wikimediaThumbnailAt(`${BASE}/thumb/6/6b/A.jpg/1280px-B.jpg`, 500)).toBeNull();
    expect(wikimediaThumbnailAt(`${BASE}/thumb/6/6b/A.svg/1280px-A.svg`, 500)).toBeNull();
    expect(wikimediaThumbnailAt(`${BASE}/thumb/6/6b/A.pdf/page1-1280px-A.pdf.jpg`, 500)).toBeNull();
    expect(wikimediaThumbnailAt(`${BASE}/thumb/6/7b/A.jpg/1280px-A.jpg`, 500)).toBeNull();
    expect(wikimediaThumbnailAt("http://upload.wikimedia.org/wikipedia/commons/6/6b/A.jpg", 500)).toBeNull();
    expect(wikimediaThumbnailAt(SUPABASE, 500)).toBeNull();
    expect(wikimediaThumbnailAt("not a url", 500)).toBeNull();
  });
});

describe("wikimediaLoaderFor", () => {
  it("selects the loader for Commons originals and thumbnails only", () => {
    expect(wikimediaLoaderFor(JPG_ORIGINAL)).toBe(wikimediaLoader);
    expect(wikimediaLoaderFor(JPG_THUMB_1280)).toBe(wikimediaLoader);
    expect(wikimediaLoaderFor(SUPABASE)).toBeUndefined();
    expect(wikimediaLoaderFor("/images/brand-placeholder.svg")).toBeUndefined();
    expect(wikimediaLoaderFor(`${BASE}/thumb/6/6b/A.jpg/page2-1280px-A.jpg`)).toBeUndefined();
    expect(wikimediaLoaderFor(null)).toBeUndefined();
  });
});
