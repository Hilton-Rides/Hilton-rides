/**
 * Shared VehicleCard (premium-redesign task 9.1).
 *
 * **Validates: Requirements 14.1, 14.2, 14.3, 14.4, 14.5, 14.6, 14.7, 14.8, 14.10, 11.5, 11.6**
 */
import { describe, it, expect, afterEach } from "vitest";
import { renderToString } from "react-dom/server";
import { render, screen, within, fireEvent, cleanup } from "@testing-library/react";
import type { VehicleListItem } from "@/lib/fleet/types";
import { VEHICLE_CARD_SIZES, VehicleCard } from "./vehicle-card";
import { BRAND_PLACEHOLDER_SRC } from "./vehicle-card-image";

const ID = "8b0f7c7e-3c1a-4a0e-9d3b-1f2e3d4c5b6a";

function vehicle(overrides: Partial<VehicleListItem> = {}): VehicleListItem {
  return {
    id: ID,
    slug: "mercedes-benz-s-class-2024",
    brand: "Mercedes-Benz",
    model: "S-Class",
    year: 2024,
    status: "available",
    categoryName: "Luxury Sedan",
    categorySlug: "luxury-sedan",
    pricePerDay: 250000,
    isSample: false,
    isFeatured: false,
    popularityCount: 0,
    createdAt: "2025-01-01T00:00:00Z",
    fuelType: "petrol",
    transmission: "automatic",
    passengers: 4,
    luggageCapacity: 3,
    airConditioning: true,
    chauffeurAvailable: true,
    description: "Flagship executive saloon with rear-seat comfort.",
    mainImage: { url: "https://upload.wikimedia.org/wikipedia/commons/a/ab/S-Class.jpg" },
    availability: "available",
    ...overrides,
  };
}

const card = () => screen.getByTestId("vehicle-card");
const link = (name: RegExp) => within(card()).getByRole("link", { name });
const srcPath = (img: HTMLElement) =>
  new URL(img.getAttribute("src")!, "http://localhost").pathname;

afterEach(cleanup);

describe("VehicleCard fields", () => {
  it("shows name, year, category, status, formatted rate and a two-line description", () => {
    render(<VehicleCard vehicle={vehicle()} />);
    const c = within(card());
    expect(c.getByRole("heading", { level: 3, name: "Mercedes-Benz S-Class" })).toBeInTheDocument();
    expect(c.getByText("2024")).toBeInTheDocument();
    expect(c.getByText("Luxury Sedan")).toBeInTheDocument();
    expect(c.getByText("Available")).toBeInTheDocument();
    expect(c.getByText("₦250,000")).toBeInTheDocument();
    expect(c.getByText(/rear-seat comfort/)).toHaveClass("line-clamp-2");
  });

  it("reserves a 16:10 image box with responsive grid sizes and vehicle alt text", () => {
    render(<VehicleCard vehicle={vehicle()} />);
    expect(screen.getByTestId("vehicle-card-media")).toHaveClass("aspect-16/10");
    const img = within(card()).getByRole("img", { name: "2024 Mercedes-Benz S-Class" });
    expect(img.getAttribute("sizes")).toBe(VEHICLE_CARD_SIZES);
    expect(img.getAttribute("loading")).toBe("lazy");
  });

  it("scales the image on hover only without reduced motion, and raises the shadow over --dur", () => {
    render(<VehicleCard vehicle={vehicle()} />);
    const img = within(card()).getByRole("img");
    expect(img.className).toContain("motion-safe:group-hover:scale-105");
    expect(img.className).toContain("duration-(--dur)");
    expect(card().className).toContain("hover:shadow-xl");
    expect(card().className).toContain("duration-(--dur)");
  });

  it("lists every specification with an icon and a text label in canonical order", () => {
    render(<VehicleCard vehicle={vehicle()} />);
    const specs = card().querySelector<HTMLElement>('dl[aria-label="Specifications"]')!;
    const rows = Array.from(specs.querySelectorAll<HTMLElement>("[data-spec]"));
    expect(rows.map((r) => r.dataset.spec)).toEqual([
      "passengers",
      "luggage",
      "transmission",
      "fuel",
      "airConditioning",
    ]);
    for (const row of rows) {
      expect(row.querySelector("svg")).not.toBeNull();
      expect(row.querySelector("dt")!.textContent!.trim()).not.toBe("");
    }
    expect(within(specs).getByText("Automatic")).toBeInTheDocument();
    expect(within(specs).getByText("Petrol")).toBeInTheDocument();
  });

  it("omits empty specifications instead of showing placeholders", () => {
    render(
      <VehicleCard
        vehicle={vehicle({ luggageCapacity: null, fuelType: null, airConditioning: null })}
      />,
    );
    const rows = Array.from(card().querySelectorAll<HTMLElement>("[data-spec]"));
    expect(rows.map((r) => r.dataset.spec)).toEqual(["passengers", "transmission"]);
    expect(card().textContent).not.toMatch(/N\/A|undefined|null/);
  });
});

describe("VehicleCard CTA", () => {
  it("offers View Details and Book Now for an available live vehicle", () => {
    render(<VehicleCard vehicle={vehicle()} />);
    expect(link(/View Details/)).toHaveAttribute("href", "/fleet/mercedes-benz-s-class-2024");
    expect(link(/Book Now/)).toHaveAttribute("href", `/booking/${ID}`);
    expect(within(card()).queryByText(/Check Availability|Enquire/)).toBeNull();
  });

  it("replaces Book Now with Check Availability when a live vehicle is not available", () => {
    render(<VehicleCard vehicle={vehicle({ availability: "booked" })} />);
    expect(within(card()).getByText("Booked")).toBeInTheDocument();
    expect(link(/Check Availability/)).toHaveAttribute(
      "href",
      "/fleet/mercedes-benz-s-class-2024#availability",
    );
    expect(within(card()).queryByText("Book Now")).toBeNull();
    expect(within(card()).getByText("₦250,000")).toBeInTheDocument();
  });

  it("shows Sample listing, Rate on request and Enquire for a sample vehicle", () => {
    render(
      <VehicleCard vehicle={vehicle({ isSample: true, pricePerDay: null, availability: "booked" })} />,
    );
    const c = within(card());
    expect(c.getByText("Sample listing")).toBeInTheDocument();
    expect(c.getByText("Rate on request")).toBeInTheDocument();
    expect(c.queryByText("/ day")).toBeNull();
    expect(link(/Enquire/)).toHaveAttribute(
      "href",
      "/contact?vehicle=mercedes-benz-s-class-2024",
    );
    expect(c.queryByText(/Book Now|Check Availability/)).toBeNull();
  });

  it("uses the legacy id URL when the vehicle has no slug", () => {
    render(<VehicleCard vehicle={vehicle({ slug: ID })} />);
    expect(link(/View Details/)).toHaveAttribute("href", `/vehicles/${ID}`);
  });

  it("prefills Book Now with the Fleet_Page window in Lagos time when one is given", () => {
    render(
      <VehicleCard
        vehicle={vehicle()}
        bookingWindow={{ pickupAt: "2026-01-10T09:00:00.000Z", returnAt: "2026-01-12T17:30:00.000Z" }}
      />,
    );
    expect(link(/Book Now/)).toHaveAttribute(
      "href",
      `/booking/${ID}?pickup=2026-01-10T10%3A00&return=2026-01-12T18%3A30`,
    );
    expect(link(/View Details/)).toHaveAttribute("href", "/fleet/mercedes-benz-s-class-2024");
  });

  it("keeps the plain Book Now link when the window is null", () => {
    render(<VehicleCard vehicle={vehicle()} bookingWindow={null} />);
    expect(link(/Book Now/)).toHaveAttribute("href", `/booking/${ID}`);
  });

  it("gives both links a 44px minimum touch target", () => {
    render(<VehicleCard vehicle={vehicle()} />);
    for (const l of within(card()).getAllByRole("link")) expect(l).toHaveClass("min-h-11");
  });
});

describe("VehicleCard badges", () => {
  it("shows Premium for featured and Electric for electric vehicles", () => {
    render(<VehicleCard vehicle={vehicle({ isFeatured: true, fuelType: "Electric" })} />);
    const highlights = within(within(card()).getByRole("list", { name: "Highlights" }));
    expect(highlights.getByText("Premium")).toBeInTheDocument();
    expect(highlights.getByText("Electric")).toBeInTheDocument();
  });

  it("shows no highlight badges for a plain live vehicle", () => {
    render(<VehicleCard vehicle={vehicle()} />);
    expect(within(card()).queryByRole("list", { name: "Highlights" })).toBeNull();
  });

  it("renders the favourite slot over the image", () => {
    render(
      <VehicleCard
        vehicle={vehicle()}
        favouriteSlot={<button type="button">Save to favourites</button>}
      />,
    );
    const media = screen.getByTestId("vehicle-card-media");
    expect(within(media).getByRole("button", { name: "Save to favourites" })).toBeInTheDocument();
  });

  it("uses no emoji or pictograph characters", () => {
    const html = renderToString(
      <VehicleCard vehicle={vehicle({ isFeatured: true, isSample: true, fuelType: "electric" })} />,
    );
    expect(html).not.toMatch(/\p{Extended_Pictographic}/u);
  });
});

describe("VehicleCard image fallback", () => {
  it("renders the Brand_Placeholder named after the vehicle when there is no valid image", () => {
    render(<VehicleCard vehicle={vehicle({ mainImage: null })} />);
    const img = within(card()).getByRole("img", { name: "2024 Mercedes-Benz S-Class" });
    expect(srcPath(img)).toBe(BRAND_PLACEHOLDER_SRC);
    expect(img.dataset.fallback).toBe("true");
  });

  it("swaps a failed image for the Brand_Placeholder in the same box", () => {
    render(<VehicleCard vehicle={vehicle()} />);
    const img = within(card()).getByRole("img");
    const boxClass = img.className;

    fireEvent.error(img);

    const after = within(card()).getByRole("img");
    expect(srcPath(after)).toBe(BRAND_PLACEHOLDER_SRC);
    expect(after.dataset.fallback).toBe("true");
    expect(after.getAttribute("alt")).toBe("2024 Mercedes-Benz S-Class");
    expect(after.className).toBe(boxClass);
    expect(after.getAttribute("data-nimg")).toBe("fill");
    expect(screen.getByTestId("vehicle-card-media")).toHaveClass("aspect-16/10");
  });
});
