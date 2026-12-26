/** Vehicle_Card decision helpers (Requirements 13.10, 13.12, 14.1-14.6). Pure. */
import { formatNaira } from "@/lib/format/locale";
import { vehiclePath } from "@/lib/utils/fleet-url";
import { bookingPrefillHref } from "./booking-form";
import type { AvailabilityStatus, BookingWindow, VehicleListItem } from "./types";

export const RATE_ON_REQUEST = "Rate on request";

export type CardCtaKind = "enquire" | "check-availability" | "book";

export interface CardCta {
  kind: CardCtaKind;
  label: string;
  /** Daily rate text, or "Rate on request". */
  priceLabel: string;
}

export function cardCta(v: {
  isSample: boolean;
  availability: AvailabilityStatus;
  pricePerDay: number | null;
}): CardCta {
  const priceLabel =
    v.isSample || v.pricePerDay == null || !Number.isFinite(v.pricePerDay)
      ? RATE_ON_REQUEST
      : formatNaira(v.pricePerDay);
  if (v.isSample) return { kind: "enquire", label: "Enquire", priceLabel };
  if (v.availability !== "available") {
    return { kind: "check-availability", label: "Check Availability", priceLabel };
  }
  return { kind: "book", label: "Book Now", priceLabel };
}

/** Element id of the availability section on the Vehicle_Details_Page (Req 14.5). */
export const AVAILABILITY_SECTION_ID = "availability";

export interface CardHrefs {
  /** Vehicle_Details_Page. */
  details: string;
  /** Target of the primary CTA chosen by `cardCta`. */
  cta: string;
}

/**
 * Link targets for a card (Req 14.4-14.6): View Details goes to the details
 * page; Book Now to the booking flow, prefilled with `bookingWindow` when the
 * Fleet_Page has one; Check Availability to the details page
 * availability section; Enquire to /contact with the vehicle identified.
 */
export function cardHrefs(
  v: Pick<VehicleListItem, "id" | "slug">,
  kind: CardCtaKind,
  bookingWindow?: BookingWindow | null,
): CardHrefs {
  const details = vehiclePath({ id: v.id, current_slug: v.slug && v.slug !== v.id ? v.slug : null });
  switch (kind) {
    case "enquire":
      return {
        details,
        cta: `/contact?${new URLSearchParams({ vehicle: v.slug || v.id }).toString()}`,
      };
    case "check-availability":
      return { details, cta: `${details}#${AVAILABILITY_SECTION_ID}` };
    case "book":
      return {
        details,
        cta: bookingWindow
          ? bookingPrefillHref(v.id, bookingWindow)
          : `/booking/${encodeURIComponent(v.id)}`,
      };
  }
}

export type SpecKey = "passengers" | "luggage" | "transmission" | "fuel" | "airConditioning";

export interface SpecItem {
  key: SpecKey;
  label: string;
  value: string;
  /** lucide-react icon name. */
  icon: "Users" | "Briefcase" | "Settings2" | "Fuel" | "Snowflake";
}

const present = (s: string | null | undefined): s is string =>
  typeof s === "string" && s.trim() !== "";
const positive = (n: number | null | undefined): n is number =>
  typeof n === "number" && Number.isFinite(n) && n > 0;
const capitalise = (s: string) => {
  const t = s.trim();
  return t.charAt(0).toUpperCase() + t.slice(1).toLowerCase();
};

/**
 * Specifications in canonical order, omitting empty values (no placeholders).
 * Air conditioning is listed only when the vehicle has it.
 */
export function buildSpecList(
  v: Pick<
    VehicleListItem,
    "passengers" | "luggageCapacity" | "transmission" | "fuelType" | "airConditioning"
  >,
): SpecItem[] {
  const out: SpecItem[] = [];
  if (positive(v.passengers)) {
    out.push({ key: "passengers", label: "Passengers", value: String(v.passengers), icon: "Users" });
  }
  if (positive(v.luggageCapacity)) {
    out.push({ key: "luggage", label: "Luggage", value: String(v.luggageCapacity), icon: "Briefcase" });
  }
  if (present(v.transmission)) {
    out.push({ key: "transmission", label: "Transmission", value: capitalise(v.transmission), icon: "Settings2" });
  }
  if (present(v.fuelType)) {
    out.push({ key: "fuel", label: "Fuel", value: capitalise(v.fuelType), icon: "Fuel" });
  }
  if (v.airConditioning === true) {
    out.push({ key: "airConditioning", label: "Air conditioning", value: "Yes", icon: "Snowflake" });
  }
  return out;
}
