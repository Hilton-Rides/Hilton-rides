/**
 * Pure helpers for the homepage quick booking island (Requirements 16.1, 23.3).
 * No I/O and no reads of the current time: callers pass `now`.
 *
 * Pickup and return are `<input type="datetime-local">` values read as
 * Africa/Lagos wall-clock time, the convention of the details BookingForm.
 * The search URL is built with `serializeFleetQuery`, so `/vehicles` reads
 * back exactly the `category`, `pickupAt` and `returnAt` sent here.
 */
import { parseLagosDateTimeLocal } from "@/lib/fleet/booking-form";
import { DEFAULT_SORT, serializeFleetQuery } from "@/lib/fleet/query";
import type { FleetFilter } from "@/lib/fleet/types";

export interface QuickBookingValues {
  pickup: string;
  return: string;
  category: FleetFilter;
}

export type QuickBookingErrors = Partial<Record<"pickup" | "return", string>>;

/** Field errors for the quick booking form; empty when it can be submitted. */
export function validateQuickBooking(values: QuickBookingValues, now: Date): QuickBookingErrors {
  const errors: QuickBookingErrors = {};
  const pickup = parseLagosDateTimeLocal(values.pickup);
  const ret = parseLagosDateTimeLocal(values.return);

  if (!values.pickup) errors.pickup = "Choose a pickup date and time";
  else if (!pickup) errors.pickup = "Enter a valid pickup date and time";
  else if (new Date(pickup.iso).getTime() < now.getTime())
    errors.pickup = "Pickup must be in the future";

  if (!values.return) errors.return = "Choose a return date and time";
  else if (!ret) errors.return = "Enter a valid return date and time";
  else if (pickup && new Date(ret.iso).getTime() <= new Date(pickup.iso).getTime())
    errors.return = "Return must be after pickup";

  return errors;
}

/**
 * Fleet_Page URL for the quick booking values: `category` (omitted for
 * "all") and the pickup/return window as ISO instants in `pickupAt` and
 * `returnAt`. Malformed times are left out rather than sent.
 */
export function quickBookingHref(values: QuickBookingValues): string {
  const params = serializeFleetQuery({
    category: values.category,
    sort: DEFAULT_SORT,
    q: "",
    pickupAt: parseLagosDateTimeLocal(values.pickup)?.iso,
    returnAt: parseLagosDateTimeLocal(values.return)?.iso,
  }).toString();
  return params ? `/vehicles?${params}` : "/vehicles";
}
