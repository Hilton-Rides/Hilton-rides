/**
 * Dashboard favourites list (premium-redesign task 9.5).
 *
 * **Validates: Requirements 18.1, 18.6**
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import type { VehicleListItem } from "@/lib/fleet/types";
import { FavouritesList } from "./favourites-list";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
}));

vi.mock("@/lib/fleet/server/favourites", () => ({
  toggleFavourite: vi.fn(),
}));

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
    mainImage: null,
    availability: "available",
  };
}

afterEach(cleanup);

describe("FavouritesList", () => {
  it("renders each favourite with the shared card and a saved toggle", () => {
    render(<FavouritesList result={{ status: "ok", vehicles: [vehicle(1), vehicle(2)] }} />);

    const list = screen.getByRole("list", { name: "Favourite vehicles" });
    const cards = within(list).getAllByTestId("vehicle-card");
    expect(cards).toHaveLength(2);
    expect(
      within(cards[0]).getByRole("button", { name: "Remove Lexus LX 1 from favourites" }),
    ).toHaveAttribute("aria-pressed", "true");
  });

  it("shows an empty State_View linking to the fleet", () => {
    render(<FavouritesList result={{ status: "ok", vehicles: [] }} />);

    const state = screen.getByTestId("state-view");
    expect(state).toHaveAttribute("data-kind", "empty");
    expect(within(state).getByRole("link", { name: "Browse the fleet" })).toHaveAttribute(
      "href",
      "/vehicles",
    );
  });

  it("shows an error State_View when favourites cannot be loaded", () => {
    render(<FavouritesList result={{ status: "error" }} />);
    expect(screen.getByRole("alert")).toHaveTextContent("We could not load your favourites");
  });
});
