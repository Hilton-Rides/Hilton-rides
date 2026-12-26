/**
 * FleetControls island (premium-redesign task 9.3).
 *
 * **Validates: Requirements 16.1, 16.4, 17.1, 17.8, 25.4**
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { parseFleetQuery } from "@/lib/fleet/query";
import { FLEET_FILTER_LABELS } from "@/lib/fleet/filter";
import { FLEET_SORT_LABELS } from "@/lib/fleet/sort";
import { FLEET_FILTERS, FLEET_SORTS } from "@/lib/fleet/types";
import {
  FleetControls,
  SEARCH_DEBOUNCE_MS,
  appliedSearchTerm,
  buildFleetHref,
} from "./fleet-controls";

const nav = vi.hoisted(() => ({
  search: "",
  push: vi.fn(),
  replace: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  usePathname: () => "/vehicles",
  useSearchParams: () => new URLSearchParams(nav.search),
  useRouter: () => ({ push: nav.push, replace: nav.replace, refresh: vi.fn() }),
}));

/** Render with the URL and the server-parsed query in agreement, as on the real page. */
function renderAt(search: string) {
  nav.search = search;
  const query = parseFleetQuery(Object.fromEntries(new URLSearchParams(search)));
  return render(<FleetControls query={query} />);
}

const searchBox = () => screen.getByRole("searchbox", { name: "Search vehicles" });
const typeSearch = (value: string) => fireEvent.change(searchBox(), { target: { value } });
const lastHref = (fn: typeof nav.push) => fn.mock.calls.at(-1)?.[0];

beforeEach(() => {
  nav.search = "";
  nav.push.mockReset();
  nav.replace.mockReset();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("buildFleetHref", () => {
  it("drops defaults and keeps unmanaged params such as pickup/return", () => {
    const current = new URLSearchParams(
      "pickupAt=2026-01-01T09:00:00.000Z&category=suvs&type=suv&returnAt=2026-01-03T09:00:00.000Z",
    );
    const href = buildFleetHref("/vehicles", current, { category: "all", sort: "recommended", q: "" });
    expect(href).toBe(
      "/vehicles?pickupAt=2026-01-01T09%3A00%3A00.000Z&returnAt=2026-01-03T09%3A00%3A00.000Z",
    );
  });

  it("writes category, sort and q and returns the bare path when nothing is set", () => {
    expect(
      buildFleetHref("/vehicles", new URLSearchParams(), {
        category: "electric",
        sort: "price-asc",
        q: "Benz",
      }),
    ).toBe("/vehicles?category=electric&sort=price-asc&q=Benz");
    expect(
      buildFleetHref("/vehicles", new URLSearchParams(), {
        category: "all",
        sort: "recommended",
        q: "",
      }),
    ).toBe("/vehicles");
  });
});

describe("appliedSearchTerm", () => {
  it("applies a term only from 2 trimmed characters", () => {
    expect(appliedSearchTerm("")).toBe("");
    expect(appliedSearchTerm(" b ")).toBe("");
    expect(appliedSearchTerm(" be ")).toBe("be");
  });
});

describe("FleetControls accessible structure", () => {
  it("offers a chip for every Fleet_Filter in a labelled group, with the current one pressed", () => {
    renderAt("category=luxury-suvs");
    const group = screen.getByRole("group", { name: "Filter by category" });
    const chips = within(group).getAllByRole("button");
    expect(chips.map((c) => c.textContent)).toEqual(FLEET_FILTERS.map((f) => FLEET_FILTER_LABELS[f]));
    for (const chip of chips) {
      expect(chip).toHaveAttribute(
        "aria-pressed",
        String(chip.textContent === FLEET_FILTER_LABELS["luxury-suvs"]),
      );
    }
  });

  it("presses All Vehicles when no category is set", () => {
    renderAt("");
    expect(screen.getByRole("button", { name: "All Vehicles" })).toHaveAttribute("aria-pressed", "true");
  });

  it("labels the sort select and offers every Fleet_Sort, reflecting the URL", () => {
    renderAt("sort=newest");
    const select = screen.getByRole("combobox", { name: "Sort by" });
    expect(within(select).getAllByRole("option").map((o) => o.textContent)).toEqual(
      FLEET_SORTS.map((s) => FLEET_SORT_LABELS[s]),
    );
    expect(select).toHaveValue("newest");
  });

  it("labels the search field and describes the 2-character minimum", () => {
    renderAt("q=Lexus");
    expect(searchBox()).toHaveValue("Lexus");
    expect(screen.getByRole("search")).toContainElement(searchBox());
    typeSearch("L");
    expect(searchBox()).toHaveAccessibleDescription("Enter at least 2 characters to search.");
  });

  it("collapses search and sort behind an expandable toggle that reports its state", () => {
    renderAt("");
    const toggle = screen.getByRole("button", { name: "Search and sort" });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    const panel = document.getElementById(toggle.getAttribute("aria-controls")!);
    expect(panel).toContainElement(searchBox());
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
  });

  it("gives chips, select, search, clear and toggle a 44px minimum touch target", () => {
    renderAt("q=Benz");
    const targets = [
      ...within(screen.getByRole("group", { name: "Filter by category" })).getAllByRole("button"),
      screen.getByRole("combobox", { name: "Sort by" }),
      searchBox(),
      screen.getByRole("button", { name: "Search and sort" }),
    ];
    for (const el of targets) expect(el.className).toMatch(/\bmin-h-11\b/);
    expect(screen.getByRole("button", { name: "Clear search" }).className).toMatch(/\bsize-11\b/);
  });
});

describe("FleetControls URL sync", () => {
  it("pushes the selected category, keeping other params and the search term", () => {
    renderAt("q=Benz&pickupAt=2026-01-01T09%3A00%3A00.000Z");
    fireEvent.click(screen.getByRole("button", { name: "Electric Vehicles" }));
    expect(nav.push).toHaveBeenCalledTimes(1);
    expect(lastHref(nav.push)).toBe(
      "/vehicles?pickupAt=2026-01-01T09%3A00%3A00.000Z&category=electric&q=Benz",
    );
    expect(nav.push.mock.calls[0][1]).toEqual({ scroll: false });
  });

  it("drops the category param (and legacy type) when All Vehicles is chosen", () => {
    renderAt("type=suv&sort=popular");
    fireEvent.click(screen.getByRole("button", { name: "All Vehicles" }));
    expect(lastHref(nav.push)).toBe("/vehicles?sort=popular");
  });

  it("does not navigate when the current chip is chosen again", () => {
    renderAt("category=suvs");
    fireEvent.click(screen.getByRole("button", { name: "SUVs" }));
    expect(nav.push).not.toHaveBeenCalled();
  });

  it("pushes the selected sort and drops it again for Recommended", () => {
    renderAt("category=suvs");
    const select = screen.getByRole("combobox", { name: "Sort by" });
    fireEvent.change(select, { target: { value: "price-desc" } });
    expect(lastHref(nav.push)).toBe("/vehicles?category=suvs&sort=price-desc");

    cleanup();
    renderAt("category=suvs&sort=price-desc");
    fireEvent.change(screen.getByRole("combobox", { name: "Sort by" }), {
      target: { value: "recommended" },
    });
    expect(lastHref(nav.push)).toBe("/vehicles?category=suvs");
  });

  it("re-syncs the search field when the URL query changes elsewhere", () => {
    const { rerender } = renderAt("q=Benz");
    nav.search = "";
    rerender(<FleetControls query={parseFleetQuery({})} />);
    expect(searchBox()).toHaveValue("");
  });
});

describe("FleetControls debounced search", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  it("replaces the URL once, 300ms after the last keystroke", () => {
    renderAt("category=suvs");
    typeSearch("Le");
    act(() => vi.advanceTimersByTime(SEARCH_DEBOUNCE_MS - 50));
    typeSearch("Lex");
    act(() => vi.advanceTimersByTime(SEARCH_DEBOUNCE_MS - 1));
    expect(nav.replace).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(1));
    expect(nav.replace).toHaveBeenCalledTimes(1);
    expect(lastHref(nav.replace)).toBe("/vehicles?category=suvs&q=Lex");
    expect(nav.push).not.toHaveBeenCalled();
  });

  it("does not apply a 1-character term", () => {
    renderAt("");
    typeSearch("L");
    act(() => vi.advanceTimersByTime(SEARCH_DEBOUNCE_MS * 2));
    expect(nav.replace).not.toHaveBeenCalled();
  });

  it("removes q when the term shrinks below 2 characters", () => {
    renderAt("q=Lexus");
    typeSearch("L");
    act(() => vi.advanceTimersByTime(SEARCH_DEBOUNCE_MS));
    expect(lastHref(nav.replace)).toBe("/vehicles");
  });

  it("applies immediately on submit and cancels the pending debounce", () => {
    renderAt("");
    typeSearch("Tesla");
    fireEvent.submit(screen.getByRole("search"));
    expect(nav.replace).toHaveBeenCalledTimes(1);
    expect(lastHref(nav.replace)).toBe("/vehicles?q=Tesla");
    act(() => vi.advanceTimersByTime(SEARCH_DEBOUNCE_MS * 2));
    expect(nav.replace).toHaveBeenCalledTimes(1);
  });

  it("clears the term with the clear button, keeping other params, and refocuses the field", () => {
    renderAt("q=Tesla&sort=newest");
    fireEvent.click(screen.getByRole("button", { name: "Clear search" }));
    expect(searchBox()).toHaveValue("");
    expect(searchBox()).toHaveFocus();
    expect(lastHref(nav.replace)).toBe("/vehicles?sort=newest");
    expect(screen.queryByRole("button", { name: "Clear search" })).not.toBeInTheDocument();
  });
});
