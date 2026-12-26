"use client";

/**
 * FleetControls island for `/vehicles` (Requirements 16.1, 16.4, 17.1, 17.8, 25.3, 25.4).
 *
 * Filter chips for every Fleet_Filter, a sort select and a debounced search
 * field. Every change is written to the URL (`category`, `sort`, `q`) and the
 * Server Component page re-renders the listing from the new query. Other URL
 * params (e.g. `pickupAt`/`returnAt`) are preserved; default values are
 * dropped so URLs stay clean.
 *
 * Below 768px the chips are a horizontally scrollable row and search + sort
 * sit in an expandable panel; from 768px everything is shown inline.
 */
import {
  useEffect,
  useId,
  useOptimistic,
  useRef,
  useState,
  useTransition,
  type ChangeEvent,
  type FormEvent,
} from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
// Per-icon Phosphor entry points: only these icons reach the client bundle.
import { CaretDown } from "@phosphor-icons/react/dist/csr/CaretDown";
import { CircleNotch } from "@phosphor-icons/react/dist/csr/CircleNotch";
import { MagnifyingGlass } from "@phosphor-icons/react/dist/csr/MagnifyingGlass";
import { SlidersHorizontal } from "@phosphor-icons/react/dist/csr/SlidersHorizontal";
import { X } from "@phosphor-icons/react/dist/csr/X";
import { FLEET_FILTER_LABELS } from "@/lib/fleet/filter";
import { FLEET_SORT_LABELS } from "@/lib/fleet/sort";
import {
  DEFAULT_SORT,
  MAX_SEARCH_LENGTH,
  MIN_SEARCH_LENGTH,
  parseFleetQuery,
  serializeFleetQuery,
} from "@/lib/fleet/query";
import { FLEET_FILTERS, FLEET_SORTS, type FleetQuery } from "@/lib/fleet/types";
import { cn } from "@/lib/utils";

/** Delay between the last keystroke and applying the search term. */
export const SEARCH_DEBOUNCE_MS = 300;

/** URL params owned by the controls; everything else is preserved. `type` is the legacy alias of `category`. */
const MANAGED_PARAMS = ["category", "type", "sort", "q"] as const;

type ControlState = Pick<FleetQuery, "category" | "sort" | "q">;

/** The search term that would be applied for raw input: trimmed, capped, "" below 2 characters. */
export function appliedSearchTerm(raw: string): string {
  return parseFleetQuery({ q: raw }).q;
}

/**
 * Build the listing href for `next`, keeping every unmanaged param from
 * `current` and omitting default values (via `serializeFleetQuery`).
 */
export function buildFleetHref(
  pathname: string,
  current: URLSearchParams | { toString(): string },
  next: ControlState,
): string {
  const params = new URLSearchParams(current.toString());
  for (const key of MANAGED_PARAMS) params.delete(key);
  serializeFleetQuery({ category: next.category, sort: next.sort, q: next.q }).forEach(
    (value, key) => params.set(key, value),
  );
  const search = params.toString();
  return search ? `${pathname}?${search}` : pathname;
}

export interface FleetControlsProps {
  /** Query parsed on the server from the current URL. */
  query: FleetQuery;
}

const focusRing =
  "focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring";

export function FleetControls({ query }: FleetControlsProps) {
  const router = useRouter();
  const pathname = usePathname() ?? "/vehicles";
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();
  const [optimistic, setOptimistic] = useOptimistic<ControlState>({
    category: query.category,
    sort: query.sort,
    q: query.q,
  });

  const [text, setText] = useState(query.q);
  const [syncedQ, setSyncedQ] = useState(query.q);
  const [panelOpen, setPanelOpen] = useState(query.q !== "" || query.sort !== DEFAULT_SORT);

  // Follow URL changes made elsewhere (e.g. "Clear all filters"), unless the
  // field already produces that term (the user's own search round-tripping).
  if (query.q !== syncedQ) {
    setSyncedQ(query.q);
    if (appliedSearchTerm(text) !== query.q) setText(query.q);
  }

  // Latest values for the debounced callback, which fires after later renders.
  const latest = useRef({ searchParams, state: optimistic });
  useEffect(() => {
    latest.current = { searchParams, state: optimistic };
  });

  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cancelPendingSearch = () => {
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = null;
  };
  useEffect(() => cancelPendingSearch, []);

  const searchInputRef = useRef<HTMLInputElement>(null);
  const ids = {
    chips: useId(),
    panel: useId(),
    sort: useId(),
    search: useId(),
    hint: useId(),
  };

  function navigate(change: Partial<ControlState>, mode: "push" | "replace") {
    const { searchParams: current, state } = latest.current;
    const next: ControlState = { ...state, ...change };
    if (next.category === state.category && next.sort === state.sort && next.q === state.q) {
      return;
    }
    const href = buildFleetHref(pathname, current ?? new URLSearchParams(), next);
    startTransition(() => {
      setOptimistic(next);
      router[mode](href, { scroll: false });
    });
  }

  function applySearch(raw: string) {
    cancelPendingSearch();
    navigate({ q: appliedSearchTerm(raw) }, "replace");
  }

  function onSearchChange(event: ChangeEvent<HTMLInputElement>) {
    const value = event.target.value;
    setText(value);
    cancelPendingSearch();
    timer.current = setTimeout(() => applySearch(value), SEARCH_DEBOUNCE_MS);
  }

  function onSearchSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    applySearch(text);
  }

  function clearSearch() {
    setText("");
    applySearch("");
    searchInputRef.current?.focus();
  }

  const trimmedLength = text.trim().length;
  const tooShort = trimmedLength > 0 && trimmedLength < MIN_SEARCH_LENGTH;

  return (
    <div
      data-testid="fleet-controls"
      aria-busy={isPending || undefined}
      className="flex flex-col gap-4"
    >
      <div className="flex items-center justify-between gap-3">
        <p id={ids.chips} className="text-sm font-semibold uppercase tracking-widest text-text-muted">
          Filter by category
        </p>
        <p role="status" className="flex items-center gap-2 text-sm text-text-muted">
          {isPending && (
            <>
              <CircleNotch className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
              Updating results
            </>
          )}
        </p>
      </div>

      {/* Mobile: one scrollable row; md+: wrapping chips. Negative margin lets the row bleed to the page edge without widening the page. */}
      <div
        role="group"
        aria-labelledby={ids.chips}
        className="-mx-4 flex snap-x gap-2 overflow-x-auto px-4 pb-1 sm:-mx-6 sm:px-6 md:mx-0 md:flex-wrap md:overflow-visible md:px-0 md:pb-0"
      >
        {FLEET_FILTERS.map((filter) => {
          const active = optimistic.category === filter;
          return (
            <button
              key={filter}
              type="button"
              aria-pressed={active}
              onClick={() => navigate({ category: filter }, "push")}
              className={cn(
                "inline-flex min-h-11 shrink-0 snap-start items-center whitespace-nowrap rounded-full border px-4 text-sm font-medium transition-colors",
                focusRing,
                active
                  ? "border-accent-gold bg-accent-gold text-accent-gold-foreground"
                  : "border-border bg-surface-raised text-text-primary hover:border-accent-gold",
              )}
            >
              {FLEET_FILTER_LABELS[filter]}
            </button>
          );
        })}
      </div>

      <button
        type="button"
        aria-expanded={panelOpen}
        aria-controls={ids.panel}
        onClick={() => setPanelOpen((open) => !open)}
        className={cn(
          "inline-flex min-h-11 items-center justify-between gap-2 rounded-lg border border-border bg-surface-raised px-4 text-sm font-medium text-text-primary md:hidden",
          focusRing,
        )}
      >
        <span className="inline-flex items-center gap-2">
          <SlidersHorizontal className="size-4" aria-hidden="true" />
          Search and sort
        </span>
        <CaretDown
          className={cn("size-4 transition-transform", panelOpen && "rotate-180")}
          aria-hidden="true"
        />
      </button>

      <div
        id={ids.panel}
        className={cn(
          "flex-col gap-4 md:flex md:flex-row md:items-start",
          panelOpen ? "flex" : "hidden",
        )}
      >
        <form role="search" onSubmit={onSearchSubmit} className="flex flex-1 flex-col gap-1.5">
          <label htmlFor={ids.search} className="text-sm font-medium text-text-primary">
            Search vehicles
          </label>
          <div className="relative">
            <MagnifyingGlass
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-text-muted"
              aria-hidden="true"
            />
            <input
              ref={searchInputRef}
              id={ids.search}
              type="search"
              name="q"
              value={text}
              onChange={onSearchChange}
              maxLength={MAX_SEARCH_LENGTH}
              autoComplete="off"
              enterKeyHint="search"
              placeholder="Brand, model or category"
              aria-describedby={ids.hint}
              className={cn(
                "min-h-11 w-full rounded-lg border border-border bg-surface-raised py-2 pr-12 pl-10 text-base text-text-primary placeholder:text-text-muted [&::-webkit-search-cancel-button]:appearance-none",
                focusRing,
              )}
            />
            {text !== "" && (
              <button
                type="button"
                onClick={clearSearch}
                aria-label="Clear search"
                className={cn(
                  "absolute top-1/2 right-0 inline-flex size-11 -translate-y-1/2 items-center justify-center rounded-lg text-text-muted hover:text-text-primary",
                  focusRing,
                )}
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            )}
          </div>
          <p id={ids.hint} className="text-xs text-text-muted">
            {tooShort
              ? `Enter at least ${MIN_SEARCH_LENGTH} characters to search.`
              : "Search by brand, model or category."}
          </p>
        </form>

        <div className="flex flex-col gap-1.5 md:w-60">
          <label htmlFor={ids.sort} className="text-sm font-medium text-text-primary">
            Sort by
          </label>
          <select
            id={ids.sort}
            name="sort"
            value={optimistic.sort}
            onChange={(event) =>
              navigate({ sort: event.target.value as ControlState["sort"] }, "push")
            }
            className={cn(
              "min-h-11 w-full rounded-lg border border-border bg-surface-raised px-3 text-base text-text-primary",
              focusRing,
            )}
          >
            {FLEET_SORTS.map((sort) => (
              <option key={sort} value={sort}>
                {FLEET_SORT_LABELS[sort]}
              </option>
            ))}
          </select>
        </div>
      </div>
    </div>
  );
}
