import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { VehicleImage } from "./vehicle-image";

const COMMONS = "https://upload.wikimedia.org/wikipedia/commons/thumb/6/6b/2022_Lexus_ES_1.jpg/1280px-2022_Lexus_ES_1.jpg";
const SUPABASE = "https://abc.supabase.co/storage/v1/object/public/vehicle-images/v1/front.jpg";

afterEach(cleanup);

const srcsetUrls = (img: HTMLElement) =>
  (img.getAttribute("srcset") ?? "").split(", ").map((entry) => entry.split(" ")[0]);

describe("VehicleImage", () => {
  it("loads Commons images as direct standard-width thumbnails, bypassing the optimizer", () => {
    render(<VehicleImage src={COMMONS} alt="2022 Lexus ES" fill sizes="(min-width: 1024px) 33vw, 100vw" priority />);
    const img = screen.getByRole("img", { name: "2022 Lexus ES" });
    const urls = srcsetUrls(img);
    expect(urls.length).toBeGreaterThan(1);
    for (const url of [...urls, img.getAttribute("src")!]) {
      expect(url).toMatch(
        /^https:\/\/upload\.wikimedia\.org\/wikipedia\/commons\/thumb\/6\/6b\/2022_Lexus_ES_1\.jpg\/(20|40|60|120|250|330|500|960|1280)px-2022_Lexus_ES_1\.jpg$/,
      );
    }
    expect(img.getAttribute("sizes")).toBe("(min-width: 1024px) 33vw, 100vw");
  });

  it("keeps the default optimizer for Supabase Storage images", () => {
    render(<VehicleImage src={SUPABASE} alt="Front" fill sizes="100vw" />);
    const img = screen.getByRole("img", { name: "Front" });
    for (const url of srcsetUrls(img)) {
      expect(url.startsWith("/_next/image?url=")).toBe(true);
      expect(new URLSearchParams(url.split("?")[1]).get("url")).toBe(SUPABASE);
    }
    expect(img.getAttribute("loading")).toBe("lazy");
  });

  it("leaves unoptimized images (the placeholder) as-is", () => {
    render(<VehicleImage src="/images/brand-placeholder.svg" alt="Placeholder" fill sizes="100vw" unoptimized />);
    const img = screen.getByRole("img", { name: "Placeholder" });
    expect(img.getAttribute("src")).toBe("/images/brand-placeholder.svg");
    expect(img.getAttribute("srcset")).toBeNull();
  });
});
