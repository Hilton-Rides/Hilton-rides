/**
 * Fleet_Page body (premium-redesign task 9.2).
 *
 * **Validates: Requirements 16.5, 16.6, 16.9, 16.10, 25.2**
 */
import { describe, it, expect, afterEach } from "vitest";
import { render, screen, within, cleanup } from "@testing-library/react";
import { parseFleetQuery } from "@/lib/fleet/query";
import type { VehicleListItem } from "@/lib/fleet/types";
import { FleetListingView, hasActiveFilters, resultCountText } from "./fleet-listing-view";

function vehicle(n: number, overrides: Partial<VehicleListItem> = {}): VehicleListItem {
  return {
    id: `00000000-0000-4000-8000-00000000000${n}`,
    slug: `vehicle-${n}`,
    brand: "Toyota",
    model: `Model ${n}`,
    year: 2024,
    status: "available",
    categoryName: "Premium SUV",
    categorySlug: "premium-suv",
    pricePerDay: 120000,
    isSample: false,
    isFeatured: false,
    popularityCount: 0,
    createdAt: "2025-01-01T00:00:00Z",
    fuelType: "petrol",
    transmission: "automatic",
    passengers: 5,
    luggageCapacity: 3,
    airConditioning: true,
    chauffeurAvailable: true,
    description: null,
    mainImage: { url: `https://upload.wikimedia.org/wikipedia/commons/a/ab/V${n}.jpg` },
    availability: "available",
    ...overrides,
  };
}

const all = parseFleetQuery({});

afterEach(cleanup);

describe("FleetListingView with results", () => {
  const vehicles = [1, 2, 3, 4].map((n) => vehicle(n));

  it("renders one h1, the result count and one card per vehicle in a 1/2/3-column grid", () => {
    render(<FleetListingView query={all} result={{ status: "ok", vehicles }} />);
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getByTestId("fleet-result-count")).toHaveTextContent("4 vehicles");

    const list = screen.getByRole("list", { name: "Vehicles" });
    expect(list).toHaveClass("grid-cols-1", "sm:grid-cols-2", "lg:grid-cols-3");
    expect(within(list).getAllByTestId("vehicle-card")).toHaveLength(4);
    expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual(
      vehicles.map((v) => `${v.brand} ${v.model}`),
    );
    expect(screen.queryByTestId("state-view")).not.toBeInTheDocument();
  });

  it("preloads only the first card image (the mobile LCP element)", () => {
    render(<FleetListingView query={all} result={{ status: "ok", vehicles }} />);
    const loading = screen
      .getAllByTestId("vehicle-card")
      .map((c) => within(c).getByRole("img").getAttribute("loading"));
    expect(loading).toEqual([null, "lazy", "lazy", "lazy"]);
  });

  it("renders the controls slot and per-vehicle favourite slot when provided", () => {
    render(
      <FleetListingView
        query={all}
        result={{ status: "ok", vehicles: vehicles.slice(0, 1) }}
        controls={<div>controls island</div>}
        renderFavourite={(v) => <button type="button">Save {v.model}</button>}
      />,
    );
    expect(screen.getByTestId("fleet-controls-slot")).toHaveTextContent("controls island");
    expect(screen.getByRole("button", { name: "Save Model 1" })).toBeInTheDocument();
  });
});

describe("FleetListingView empty and error states", () => {
  it("shows the empty State_View with a clear-filters link when filters are active", () => {
    const query = parseFleetQuery({ category: "luxury-sedans" });
    render(<FleetListingView query={query} result={{ status: "ok", vehicles: [] }} />);
    expect(screen.getByTestId("fleet-result-count")).toHaveTextContent("0 vehicles in Luxury Sedans");
    const state = screen.getByTestId("state-view");
    expect(state).toHaveAttribute("data-kind", "empty");
    expect(state).toHaveAttribute("role", "status");
    expect(within(state).getByRole("link", { name: "Clear all filters" })).toHaveAttribute(
      "href",
      "/vehicles",
    );
    expect(screen.queryByRole("list", { name: "Vehicles" })).not.toBeInTheDocument();
  });

  it("offers contact instead of clearing filters when no filter is active", () => {
    render(<FleetListingView query={all} result={{ status: "ok", vehicles: [] }} />);
    const state = screen.getByTestId("state-view");
    expect(within(state).queryByRole("link", { name: "Clear all filters" })).not.toBeInTheDocument();
    expect(within(state).getByRole("link", { name: "Contact us" })).toHaveAttribute("href", "/contact");
  });

  it("shows an error State_View and no count when the listing fails to load", () => {
    render(<FleetListingView query={all} result={{ status: "error" }} />);
    expect(screen.getByRole("alert")).toHaveAttribute("data-kind", "error");
    expect(screen.queryByTestId("fleet-result-count")).not.toBeInTheDocument();
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
  });
});

describe("FleetListingView booking window", () => {
  const PICKUP = "2026-01-10T09:00:00.000Z";
  const RETURN = "2026-01-12T17:30:00.000Z";
  const withWindow = parseFleetQuery({
    category: "suvs",
    q: "Toyota",
    pickupAt: PICKUP,
    returnAt: RETURN,
  });

  it("shows the date range and a Clear dates link with the count, and prefills Book Now", () => {
    render(
      <FleetListingView query={withWindow} result={{ status: "ok", vehicles: [vehicle(1)] }} />,
    );
    const summary = screen.getByTestId("fleet-result-summary");
    expect(within(summary).getByTestId("fleet-result-count")).toBeInTheDocument();
    expect(within(summary).getByTestId("fleet-window-summary")).toHaveTextContent(
      "10 Jan 2026, 10:00 to 12 Jan 2026, 18:30",
    );
    const clear = within(summary).getByRole("link", { name: "Clear dates" });
    const href = new URL(clear.getAttribute("href")!, "http://localhost");
    expect(href.pathname).toBe("/vehicles");
    expect(href.searchParams.get("category")).toBe("suvs");
    expect(href.searchParams.get("q")).toBe("Toyota");
    expect(href.searchParams.has("pickupAt")).toBe(false);
    expect(href.searchParams.has("returnAt")).toBe(false);

    const card = screen.getByTestId("vehicle-card");
    expect(within(card).getByRole("link", { name: /Book Now/ })).toHaveAttribute(
      "href",
      `/booking/${vehicle(1).id}?pickup=2026-01-10T10%3A00&return=2026-01-12T18%3A30`,
    );
  });

  it("keeps the date range and Clear dates link in the empty state", () => {
    render(<FleetListingView query={withWindow} result={{ status: "ok", vehicles: [] }} />);
    expect(screen.getByTestId("state-view")).toHaveAttribute("data-kind", "empty");
    const summary = screen.getByTestId("fleet-result-summary");
    expect(within(summary).getByTestId("fleet-window-summary")).toHaveTextContent(
      "10 Jan 2026, 10:00 to 12 Jan 2026, 18:30",
    );
    expect(within(summary).getByRole("link", { name: "Clear dates" })).toBeInTheDocument();
  });

  it("shows no date range and plain Book Now links without a valid window", () => {
    const reversed = parseFleetQuery({ pickupAt: RETURN, returnAt: PICKUP });
    render(<FleetListingView query={reversed} result={{ status: "ok", vehicles: [vehicle(1)] }} />);
    expect(screen.queryByTestId("fleet-window-summary")).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Clear dates" })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Book Now/ })).toHaveAttribute(
      "href",
      `/booking/${vehicle(1).id}`,
    );
  });
});

describe("result count text and active filters", () => {
  it("names the filter and search term, and uses the singular for one vehicle", () => {
    expect(resultCountText(1, all)).toBe("1 vehicle");
    expect(resultCountText(3, parseFleetQuery({ category: "electric", q: "BYD" }))).toBe(
      "3 vehicles in Electric Vehicles matching \u201cBYD\u201d",
    );
  });

  it("maps the legacy type parameter and ignores unknown categories", () => {
    expect(resultCountText(2, parseFleetQuery({ type: "suv" }))).toBe("2 vehicles in SUVs");
    const unknown = parseFleetQuery({ category: "spaceships" });
    expect(resultCountText(2, unknown)).toBe("2 vehicles");
    expect(hasActiveFilters(unknown)).toBe(false);
  });

  it("treats search, category and dates as active filters but not sort", () => {
    expect(hasActiveFilters(parseFleetQuery({ sort: "price-asc" }))).toBe(false);
    expect(hasActiveFilters(parseFleetQuery({ q: "lexus" }))).toBe(true);
    expect(hasActiveFilters(parseFleetQuery({ category: "chauffeur" }))).toBe(true);
    expect(hasActiveFilters(parseFleetQuery({ pickupAt: "2026-01-10T10:00:00Z" }))).toBe(true);
  });
});
