/**
 * Listing query parse/serialise (Requirements 16.4-16.7, 17.1, 17.2, 17.8, 17.9).
 * parseFleetQuery is total: it never throws and always returns a valid query.
 */
import { formatDateTime } from "@/lib/format/locale";
import { isFleetFilter, legacyTypeToFilter } from "./filter";
import { FLEET_SORTS, type BookingWindow, type FleetQuery, type FleetSort } from "./types";

export const DEFAULT_CATEGORY = "all" as const;
export const DEFAULT_SORT = "recommended" as const;
export const MIN_SEARCH_LENGTH = 2;
export const MAX_SEARCH_LENGTH = 100;

type SearchParams = Record<string, string | string[] | undefined>;

function first(sp: SearchParams, key: string): string | undefined {
  const raw = Object.prototype.hasOwnProperty.call(sp, key) ? sp[key] : undefined;
  const v = Array.isArray(raw) ? raw[0] : raw;
  return typeof v === "string" ? v : undefined;
}

function isSort(v: unknown): v is FleetSort {
  return typeof v === "string" && (FLEET_SORTS as readonly string[]).includes(v);
}

function normaliseSearch(raw: string | undefined): string {
  const q = (raw ?? "").trim().slice(0, MAX_SEARCH_LENGTH).trim();
  return q.length >= MIN_SEARCH_LENGTH ? q : "";
}

function normaliseIso(raw: string | undefined): string | undefined {
  if (!raw) return undefined;
  const d = new Date(raw);
  return Number.isNaN(d.getTime()) ? undefined : d.toISOString();
}

export function parseFleetQuery(sp: SearchParams | null | undefined): FleetQuery {
  const params: SearchParams = sp && typeof sp === "object" ? sp : {};
  try {
    const category = first(params, "category");
    const type = first(params, "type");
    const filter = isFleetFilter(category)
      ? category
      : category === undefined && type !== undefined
        ? legacyTypeToFilter(type)
        : DEFAULT_CATEGORY;
    const sort = first(params, "sort");
    const query: FleetQuery = {
      category: filter,
      sort: isSort(sort) ? sort : DEFAULT_SORT,
      q: normaliseSearch(first(params, "q")),
    };
    const pickupAt = normaliseIso(first(params, "pickupAt"));
    const returnAt = normaliseIso(first(params, "returnAt"));
    if (pickupAt) query.pickupAt = pickupAt;
    if (returnAt) query.returnAt = returnAt;
    return query;
  } catch {
    return { category: DEFAULT_CATEGORY, sort: DEFAULT_SORT, q: "" };
  }
}

/** Default values are omitted so URLs stay clean. */
export function serializeFleetQuery(q: FleetQuery): URLSearchParams {
  const out = new URLSearchParams();
  if (q.category !== DEFAULT_CATEGORY) out.set("category", q.category);
  if (q.sort !== DEFAULT_SORT) out.set("sort", q.sort);
  if (q.q) out.set("q", q.q);
  if (q.pickupAt) out.set("pickupAt", q.pickupAt);
  if (q.returnAt) out.set("returnAt", q.returnAt);
  return out;
}

/**
 * The active booking window: `{ pickupAt, returnAt }` only when both are valid
 * dates and return is after pickup, otherwise null.
 */
export function requestedWindow(
  query: Pick<FleetQuery, "pickupAt" | "returnAt">,
): BookingWindow | null {
  const pickupAt = normaliseIso(query.pickupAt);
  const returnAt = normaliseIso(query.returnAt);
  if (!pickupAt || !returnAt) return null;
  if (new Date(returnAt).getTime() <= new Date(pickupAt).getTime()) return null;
  return { pickupAt, returnAt };
}

/** "5 Mar 2025, 10:00 to 7 Mar 2025, 18:00" in the Business_Locale (Req 23.2). */
export function windowSummaryText(window: BookingWindow): string {
  return `${formatDateTime(window.pickupAt)} to ${formatDateTime(window.returnAt)}`;
}

/** Listing href without `pickupAt`/`returnAt`, keeping `category`, `sort` and `q`. */
export function clearWindowHref(
  query: Pick<FleetQuery, "category" | "sort" | "q">,
  pathname = "/vehicles",
): string {
  const search = serializeFleetQuery({
    category: query.category,
    sort: query.sort,
    q: query.q,
  }).toString();
  return search ? `${pathname}?${search}` : pathname;
}

/** Escape `\`, `%` and `_` so a LIKE/ILIKE pattern matches the literal string. */
export function escapeLikePattern(s: string): string {
  return s.replace(/[\\%_]/g, (c) => `\\${c}`);
}
