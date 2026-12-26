/**
 * Vehicle_Details_Page body (premium-redesign task 10.1).
 *
 * **Validates: Requirements 19.2, 19.3, 19.4, 19.5, 19.6, 19.12, 13.10, 13.12**
 */
import { describe, it, expect, afterEach, vi } from "vitest";
import { render, screen, within, cleanup } from "@testing-library/react";
import { allowedServiceModes } from "@/lib/booking/validation";
import type { VehicleDetail } from "@/lib/fleet/server/vehicle-detail";
import type { VehicleListItem } from "@/lib/fleet/types";
import { buildMonthCalendar } from "@/lib/fleet/detail";
import { VehicleDetailsView } from "./vehicle-details-view";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
}));

const ID = "8b0f7c7e-3c1a-4a0e-9d3b-1f2e3d4c5b6a";
const NOW = new Date("2025-03-15T09:00:00Z");

function detail(overrides: Partial<VehicleDetail> = {}): VehicleDetail {
  return {
    id: ID,
    slug: "mercedes-benz-s-class-2024",
    brand: "Mercedes-Benz",
    model: "S-Class",
    year: 2024,
    status: "available",
    description: "Flagship executive saloon.",
    pricePerDay: 250000,
    isSample: false,
    isFeatured: false,
    chauffeurAvailable: true,
    selfDriveAvailable: true,
    category: { id: "cat-1", name: "Luxury Sedan", slug: "luxury-sedan" },
    gallery: [
      {
        id: "img-1",
        url: "https://upload.wikimedia.org/a.jpg",
        view: "front_exterior",
        displayOrder: 0,
        isMain: true,
        attribution: {
          author: "Jane Doe",
          licence: "CC BY-SA 4.0",
          licenceUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
          sourceUrl: "https://commons.wikimedia.org/wiki/File:A.jpg",
        },
      },
      { id: "img-2", url: "https://upload.wikimedia.org/b.jpg", view: "interior_dashboard", displayOrder: 1, isMain: false, attribution: null },
    ],
    specs: {
      passengers: 4,
      luggageCapacity: null,
      transmission: "automatic",
      fuelType: "petrol",
      engine: "3.0 L inline-6",
      driveType: null,
      airConditioning: true,
    },
    specSources: {},
    features: ["Massage seats", "Burmester audio"],
    safetyFeatures: [],
    rentalConditions: ["Minimum age 25"],
    availability: "available",
    availabilityIntervals: [
      { start: new Date("2025-03-20T09:00:00Z"), end: new Date("2025-03-21T23:00:00Z"), kind: "booking" },
    ],
    ...overrides,
  };
}

function related(i: number): VehicleListItem {
  return {
    id: `rel-${i}`,
    slug: `related-${i}`,
    brand: "Lexus",
    model: `LS ${i}`,
    year: 2023,
    status: "available",
    categoryName: "Luxury Sedan",
    categorySlug: "luxury-sedan",
    pricePerDay: 200000,
    isSample: false,
    isFeatured: false,
    popularityCount: 0,
    createdAt: "2025-01-01T00:00:00Z",
    fuelType: "hybrid",
    transmission: "automatic",
    passengers: 4,
    luggageCapacity: 2,
    airConditioning: true,
    chauffeurAvailable: true,
    description: null,
    mainImage: null,
    availability: "available",
  };
}

function renderView(vehicle = detail(), rel: VehicleListItem[] = [], selfDriveEnabled = true) {
  return render(
    <VehicleDetailsView
      vehicle={vehicle}
      durationRates={
        vehicle.isSample
          ? []
          : [
              { unit: "day", label: "Daily", amountNaira: 250000 },
              { unit: "week", label: "Weekly", amountNaira: 1500000 },
            ]
      }
      calendar={buildMonthCalendar(vehicle.availabilityIntervals, NOW)}
      related={rel}
      serviceModes={allowedServiceModes(vehicle, selfDriveEnabled)}
    />,
  );
}

afterEach(cleanup);

describe("VehicleDetailsView", () => {
  it("renders exactly one h1 with the vehicle name and the identity facts", () => {
    const { container } = renderView();
    expect(container.querySelectorAll("h1")).toHaveLength(1);
    expect(screen.getByRole("heading", { level: 1, name: "Mercedes-Benz S-Class" })).toBeInTheDocument();
    expect(screen.getByText("Manufacturer").nextElementSibling).toHaveTextContent("Mercedes-Benz");
    expect(screen.getByText("Model").nextElementSibling).toHaveTextContent("S-Class");
    expect(screen.getByText("Category").nextElementSibling).toHaveTextContent("Luxury Sedan");
  });

  it("shows the formatted daily rate and the booking form with both service modes", () => {
    renderView();
    expect(screen.getByTestId("detail-rate")).toHaveTextContent("₦250,000 / day");
    const panel = document.getElementById("book")!;
    expect(within(panel).getByRole("button", { name: /Book Now/ })).toBeInTheDocument();
    expect(within(panel).getAllByRole("radio")).toHaveLength(2);
    expect(within(panel).getByRole("link", { name: /Check availability/ })).toHaveAttribute(
      "href",
      "#availability",
    );
    expect(screen.queryByText("Sample listing")).not.toBeInTheDocument();
  });

  it("offers only Chauffeur-driven with the notice when the Self_Drive_Policy is off", () => {
    renderView(detail(), [], false);
    expect(screen.queryByRole("radio")).not.toBeInTheDocument();
    expect(screen.getByTestId("chauffeur-only-notice")).toHaveTextContent(
      "This vehicle is chauffeur-driven only",
    );
  });

  it("renders the gallery island with the main image, one thumbnail per image and attribution", () => {
    renderView();
    const gallery = screen.getByTestId("detail-gallery");
    expect(within(gallery).getByRole("img", { name: "2024 Mercedes-Benz S-Class — front exterior" })).toBeInTheDocument();
    expect(within(screen.getByTestId("gallery-thumbnails")).getAllByRole("button")).toHaveLength(2);
    const credit = within(gallery).getByTestId("gallery-attribution");
    expect(credit).toHaveTextContent("Jane Doe");
    expect(within(credit).getByRole("link", { name: /^Source/ })).toHaveAttribute(
      "href",
      "https://commons.wikimedia.org/wiki/File:A.jpg",
    );
  });

  it("falls back to the placeholder when the gallery is empty", () => {
    renderView(detail({ gallery: [] }));
    const img = within(screen.getByTestId("detail-gallery")).getByRole("img");
    expect(img).toHaveAttribute("data-fallback", "true");
  });

  it("lists non-empty specifications only", () => {
    const { container } = renderView();
    const keys = [...container.querySelectorAll("[data-spec]")].map((el) => el.getAttribute("data-spec"));
    expect(keys).toEqual(["passengers", "transmission", "fuel", "engine", "airConditioning"]);
  });

  it("renders features and conditions as separate lists and omits empty ones", () => {
    const { container } = renderView();
    const lists = [...container.querySelectorAll("[data-list]")].map((el) => el.getAttribute("data-list"));
    expect(lists).toEqual(["features", "conditions"]);
    expect(screen.queryByRole("heading", { name: "Safety features" })).not.toBeInTheDocument();
  });

  it("shows the pricing section with duration rates", () => {
    const { container } = renderView();
    expect(container.querySelector('[data-rate="week"]')).toHaveTextContent("₦1,500,000 / week");
  });

  it("renders the availability section with the anchor id and marked dates", () => {
    const { container } = renderView();
    const section = container.querySelector("#availability");
    expect(section).not.toBeNull();
    const marked = [...section!.querySelectorAll('[data-unavailable="true"]')].map((el) =>
      el.getAttribute("data-date"),
    );
    expect(marked).toEqual(["2025-03-20", "2025-03-21"]);
    expect(within(section as HTMLElement).getByText("20 Mar 2025, unavailable")).toBeInTheDocument();
  });

  it("renders up to the supplied related vehicles with the shared card", () => {
    renderView(detail(), [related(1), related(2)]);
    expect(screen.getByRole("heading", { level: 2, name: "Related vehicles" })).toBeInTheDocument();
    expect(screen.getAllByTestId("vehicle-card")).toHaveLength(2);
  });

  it("omits the related section when there are no related vehicles", () => {
    renderView();
    expect(screen.queryByRole("heading", { name: "Related vehicles" })).not.toBeInTheDocument();
  });

  it("labels sample vehicles, shows Rate on request and offers Enquire instead of booking", () => {
    renderView(detail({ isSample: true, pricePerDay: null }));
    expect(screen.getByText("Sample listing")).toBeInTheDocument();
    expect(screen.getByTestId("detail-rate")).toHaveTextContent(/^Rate on request$/);
    expect(screen.queryByRole("button", { name: /Book Now/ })).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Pickup date and time")).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: /^Enquire/ })).toHaveAttribute(
      "href",
      "/contact?vehicle=mercedes-benz-s-class-2024",
    );
  });
});
