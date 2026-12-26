/** Fleet_Sort comparators (Requirements 17.3-17.7). Pure and deterministic. */
import type { FleetSort, VehicleListItem } from "./types";

export type { FleetSort } from "./types";

/** Display label per Fleet_Sort, for the sort control. */
export const FLEET_SORT_LABELS: Readonly<Record<FleetSort, string>> = {
  recommended: "Recommended",
  popular: "Most Popular",
  "price-asc": "Price Low to High",
  "price-desc": "Price High to Low",
  newest: "Newest Additions",
};

export type Sortable = Pick<
  VehicleListItem,
  "id" | "isFeatured" | "popularityCount" | "createdAt" | "pricePerDay" | "isSample"
>;

const time = (iso: string): number => {
  const t = Date.parse(iso);
  return Number.isNaN(t) ? 0 : t;
};
const idAsc = (a: Sortable, b: Sortable) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
const popularityDesc = (a: Sortable, b: Sortable) => b.popularityCount - a.popularityCount;
const newestDesc = (a: Sortable, b: Sortable) => time(b.createdAt) - time(a.createdAt);
const hasRate = (v: Sortable) => !v.isSample && v.pricePerDay != null;

function priceCompare(dir: 1 | -1) {
  return (a: Sortable, b: Sortable) => {
    const ra = hasRate(a);
    const rb = hasRate(b);
    if (ra !== rb) return ra ? -1 : 1; // samples / no rate last
    if (ra && rb) return dir * ((a.pricePerDay as number) - (b.pricePerDay as number));
    return 0;
  };
}

export function compareForSort(sort: FleetSort): (a: Sortable, b: Sortable) => number {
  const keys: Array<(a: Sortable, b: Sortable) => number> = [];
  switch (sort) {
    case "popular":
      keys.push(popularityDesc, newestDesc);
      break;
    case "price-asc":
      keys.push(priceCompare(1));
      break;
    case "price-desc":
      keys.push(priceCompare(-1));
      break;
    case "newest":
      keys.push(newestDesc);
      break;
    case "recommended":
    default:
      keys.push((a, b) => Number(b.isFeatured) - Number(a.isFeatured), popularityDesc, newestDesc);
  }
  keys.push(idAsc);
  return (a, b) => {
    for (const k of keys) {
      const r = k(a, b);
      if (r !== 0) return r;
    }
    return 0;
  };
}
