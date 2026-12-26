/**
 * Homepage Fleet_Section (premium-redesign task 9.4).
 *
 * **Validates: Requirements 14.9, 14.10, 16.1, 25.2**
 */
import { describe, it, expect, afterEach } from "vitest";
import { render, screen, within, cleanup } from "@testing-library/react";
import { FLEET_FILTER_LABELS } from "@/lib/fleet/filter";
import { parseFleetQuery } from "@/lib/fleet/query";
import { FLEET_FILTERS, type VehicleListItem } from "@/lib/fleet/types";
import { FLEET_SECTION_LIMIT, FleetSection, fleetFilterHref } from "./fleet-section";

function vehicle(n: number): VehicleListItem {
  return {
    id: `00000000-0000-4000-8000-00000000000${n}`,
    slug: `vehicle-${n}`,
    brand: "Lexus",
    model: `LX ${n}`,
    year: 2024,
    status: "available",
    categoryName: "Luxury SUV",
    categorySlug: "luxury-suv",
    pricePerDay: 180000,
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
    mainImage: { url: `https://upload.wikimedia.org/wikipedia/commons/a/ab/LX${n}.jpg` },
    availability: "available",
  };
}

/** Emoji and other Unicode pictographs (Requirement 14.10). */
const PICTOGRAPH = /\p{Extended_Pictographic}/u;

afterEach(cleanup);

describe("FleetSection", () => {
  it("offers every Fleet_Filter as a link to the pre-filtered Fleet_Page", () => {
    render(<FleetSection result={{ status: "ok", vehicles: [vehicle(1)] }} />);
    const nav = screen.getByRole("navigation", { name: "Browse the fleet by category" });
    const links = within(nav).getAllByRole("link");
    expect(links.map((l) => l.textContent)).toEqual(FLEET_FILTERS.map((f) => FLEET_FILTER_LABELS[f]));
    links.forEach((link, i) => {
      const href = link.getAttribute("href") ?? "";
      expect(href).toBe(fleetFilterHref(FLEET_FILTERS[i]));
      const params = new URLSearchParams(href.split("?")[1] ?? "");
      expect(parseFleetQuery(Object.fromEntries(params)).category).toBe(FLEET_FILTERS[i]);
    });
    expect(PICTOGRAPH.test(nav.textContent ?? "")).toBe(false);
    expect(fleetFilterHref("all")).toBe("/vehicles");
    expect(fleetFilterHref("buses-vans")).toBe("/vehicles?category=buses-vans");
  });

  it("shows at most six VehicleCards with h3 names in a 1/2/3-column grid under one h2", () => {
    const vehicles = [1, 2, 3, 4, 5, 6, 7, 8].map(vehicle);
    render(<FleetSection result={{ status: "ok", vehicles }} />);

    expect(screen.queryAllByRole("heading", { level: 1 })).toHaveLength(0);
    expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent("Explore our fleet");

    const grid = screen.getByRole("list", { name: "Fleet vehicles" });
    expect(grid).toHaveClass("grid-cols-1", "sm:grid-cols-2", "lg:grid-cols-3");
    expect(within(grid).getAllByTestId("vehicle-card")).toHaveLength(FLEET_SECTION_LIMIT);
    expect(within(grid).getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toEqual(
      vehicles.slice(0, FLEET_SECTION_LIMIT).map((v) => `${v.brand} ${v.model}`),
    );
    expect(screen.getByRole("link", { name: "View full fleet" })).toHaveAttribute("href", "/vehicles");
    expect(screen.queryByTestId("state-view")).not.toBeInTheDocument();
  });

  it("shows an empty State_View when no vehicle is listed", () => {
    render(<FleetSection result={{ status: "ok", vehicles: [] }} />);
    const state = screen.getByTestId("state-view");
    expect(state).toHaveAttribute("data-kind", "empty");
    expect(within(state).getByRole("heading", { level: 3 })).toBeInTheDocument();
    expect(within(state).getByRole("link", { name: "Contact us" })).toHaveAttribute("href", "/contact");
    expect(screen.queryByRole("list", { name: "Fleet vehicles" })).not.toBeInTheDocument();
  });

  it("shows an error State_View and keeps the filter links when loading fails", () => {
    render(<FleetSection result={{ status: "error" }} />);
    const state = screen.getByRole("alert");
    expect(state).toHaveAttribute("data-kind", "error");
    expect(within(state).getByRole("link", { name: "View full fleet" })).toHaveAttribute("href", "/vehicles");
    expect(
      within(screen.getByRole("navigation", { name: "Browse the fleet by category" })).getAllByRole("link"),
    ).toHaveLength(FLEET_FILTERS.length);
  });
});
