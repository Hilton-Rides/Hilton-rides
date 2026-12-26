/**
 * Homepage quick booking island and its pure helpers (premium-redesign task 12.7).
 *
 * **Validates: Requirements 14.10, 16.1, 23.3**
 */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderToString } from "react-dom/server";
import { render, screen, within, cleanup, fireEvent } from "@testing-library/react";
import { FLEET_FILTER_LABELS } from "@/lib/fleet/filter";
import { lagosDateTimeLocal } from "@/lib/fleet/booking-form";
import { parseFleetQuery } from "@/lib/fleet/query";
import { FLEET_FILTERS } from "@/lib/fleet/types";
import { QuickBooking } from "./quick-booking";
import { quickBookingHref, validateQuickBooking } from "./quick-booking-core";

const push = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace: vi.fn(), prefetch: vi.fn() }),
}));

/** Emoji and other Unicode pictographs (Requirement 14.10). */
const PICTOGRAPH = /\p{Extended_Pictographic}/u;

function paramsOf(href: string) {
  return Object.fromEntries(new URLSearchParams(href.split("?")[1] ?? ""));
}

beforeEach(() => push.mockClear());
afterEach(cleanup);

describe("quickBookingHref", () => {
  it("sends category and the Lagos pickup/return window in the params /vehicles reads", () => {
    const href = quickBookingHref({
      pickup: "2030-03-05T10:00",
      return: "2030-03-07T18:30",
      category: "luxury-suvs",
    });
    expect(href.startsWith("/vehicles?")).toBe(true);
    const params = paramsOf(href);
    expect(Object.keys(params).sort()).toEqual(["category", "pickupAt", "returnAt"]);

    const query = parseFleetQuery(params);
    expect(query.category).toBe("luxury-suvs");
    // Africa/Lagos is UTC+1.
    expect(query.pickupAt).toBe("2030-03-05T09:00:00.000Z");
    expect(query.returnAt).toBe("2030-03-07T17:30:00.000Z");
  });

  it("omits the default category and drops malformed times", () => {
    expect(paramsOf(quickBookingHref({ pickup: "2030-03-05T10:00", return: "2030-03-06T10:00", category: "all" }))).not.toHaveProperty("category");
    expect(quickBookingHref({ pickup: "2030-02-30T10:00", return: "", category: "all" })).toBe("/vehicles");
  });
});

describe("validateQuickBooking", () => {
  const now = new Date("2030-03-01T12:00:00Z");

  it("requires both times, a future pickup and a return after pickup", () => {
    expect(validateQuickBooking({ pickup: "", return: "", category: "all" }, now)).toEqual({
      pickup: "Choose a pickup date and time",
      return: "Choose a return date and time",
    });
    expect(
      validateQuickBooking({ pickup: "2030-02-28T10:00", return: "2030-03-02T10:00", category: "all" }, now).pickup,
    ).toBe("Pickup must be in the future");
    expect(
      validateQuickBooking({ pickup: "2030-03-05T10:00", return: "2030-03-05T10:00", category: "all" }, now).return,
    ).toBe("Return must be after pickup");
    expect(
      validateQuickBooking({ pickup: "2030-03-05T10:00", return: "2030-03-06T10:00", category: "all" }, now),
    ).toEqual({});
  });
});

describe("QuickBooking", () => {
  it("renders no time-derived min in the server HTML", () => {
    const html = renderToString(<QuickBooking />);
    expect(html).not.toMatch(/\bmin="/);
  });

  it("labels every field, lists every Fleet_Filter without emoji, and sets min after mount", () => {
    render(<QuickBooking />);
    expect(screen.getByRole("heading", { level: 2 })).toBeInTheDocument();

    const pickup = screen.getByLabelText("Pickup date and time");
    const ret = screen.getByLabelText("Return date and time");
    const select = screen.getByLabelText("Vehicle category") as HTMLSelectElement;
    expect(pickup).toHaveAttribute("type", "datetime-local");
    expect(ret).toHaveAttribute("type", "datetime-local");
    expect(pickup.getAttribute("min")).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/);

    const options = within(select).getAllByRole("option") as HTMLOptionElement[];
    expect(options.map((o) => o.value)).toEqual([...FLEET_FILTERS]);
    expect(options.map((o) => o.textContent)).toEqual(FLEET_FILTERS.map((f) => FLEET_FILTER_LABELS[f]));
    expect(select.value).toBe("all");

    const section = screen.getByRole("region");
    expect(PICTOGRAPH.test(section.textContent ?? "")).toBe(false);
  });

  it("shows errors linked by aria-describedby and does not navigate when invalid", () => {
    render(<QuickBooking />);
    fireEvent.click(screen.getByRole("button", { name: /search vehicles/i }));

    const pickup = screen.getByLabelText("Pickup date and time");
    expect(pickup).toHaveAttribute("aria-invalid", "true");
    expect(pickup).toHaveAccessibleDescription(/Choose a pickup date and time/);
    expect(screen.getByLabelText("Return date and time")).toHaveAccessibleDescription(
      /Choose a return date and time/,
    );
    expect(push).not.toHaveBeenCalled();
  });

  it("submits to /vehicles with category, pickupAt and returnAt", () => {
    const day = 24 * 60 * 60 * 1000;
    const pickup = lagosDateTimeLocal(new Date(Date.now() + 2 * day));
    const ret = lagosDateTimeLocal(new Date(Date.now() + 4 * day));
    render(<QuickBooking />);

    fireEvent.change(screen.getByLabelText("Pickup date and time"), { target: { value: pickup } });
    fireEvent.change(screen.getByLabelText("Return date and time"), { target: { value: ret } });
    fireEvent.change(screen.getByLabelText("Vehicle category"), { target: { value: "electric" } });
    fireEvent.click(screen.getByRole("button", { name: /search vehicles/i }));

    expect(push).toHaveBeenCalledTimes(1);
    const href = push.mock.calls[0][0] as string;
    expect(href).toBe(quickBookingHref({ pickup, return: ret, category: "electric" }));
    const query = parseFleetQuery(paramsOf(href));
    expect(query.category).toBe("electric");
    expect(query.pickupAt).toBeDefined();
    expect(query.returnAt).toBeDefined();
  });
});
